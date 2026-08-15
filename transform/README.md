# Phase 5/6 — dbt transform

Phase 5 built two marts on top of Phase 3/4's `MARKET_SIZING_DB.RAW` landing
schema, per decision 0002's methodology and
[`docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md`](../docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md).
Phase 6 (`quant-analyst`) extended the same dbt project with the peer
median/quartile benchmarking statistics and formalized TAM-range/confidence
methodology decision 0002 named and Phase 5 explicitly deferred — see
[`docs/decisions/0006-phase6-benchmarking-statistics-and-tam-confidence-methodology.md`](../docs/decisions/0006-phase6-benchmarking-statistics-and-tam-confidence-methodology.md).

| Layer | Models | Materialization | Schema |
|---|---|---|---|
| staging | `stg_edgar__companies`, `stg_edgar__xbrl_facts`, `stg_bls__qcew_industry`, `stg_census__industry_receipts`, `stg_sic_naics_crosswalk`, `stg_edgar__sic_index` (Phase 6) | view | `STAGING` |
| intermediate | `int_edgar_financials_pivoted`, `int_comp_financials_metrics_long` (Phase 6) | view | `INTERMEDIATE` |
| marts | `mart_comp_financials`, `mart_market_sizing`, `mart_peer_benchmark_stats` (Phase 6), `mart_comp_peer_benchmark` (Phase 6), `mart_tam_estimate` (Phase 6) | table | `MARTS` |

**Phase 6 marts, briefly:**
- `mart_peer_benchmark_stats` — peer median/p25/p75 for each of decision
  0002 section 3's nine peer-compared ratios, computed only from
  `meets_peer_set_criteria = TRUE` rows (Phase 5's own disclosed flag,
  consumed as instructed, not re-derived). One row per
  `(sic, fiscal_year, metric_name)`.
- `mart_comp_peer_benchmark` — the actual competitive-benchmarking answer:
  every company/period's metric value placed against its peer group as
  `top_quartile` / `above_median` / `below_median` / `bottom_quartile` (a
  purely statistical placement, not a good/bad judgment — see the model's
  own doc block).
- `mart_tam_estimate` — turns `mart_market_sizing`'s two lenses into a
  stated TAM range (`tam_low`/`tam_high`, the two real lenses themselves,
  not an invented confidence pad) plus a `confidence_tier` driven by a live,
  re-computable sample-coverage ratio against the full known EDGAR SIC
  universe (`stg_edgar__sic_index`), not a static disclosure that goes stale
  once `EDGAR_MAX_COMPANIES` is raised.

Seed: `seeds/sic_naics_crosswalk.csv` — the real, official Census Bureau
1987-SIC-to-1997-NAICS concordance
(`census.gov/naics/concordances/1987_SIC_to_1997_NAICS.xls`), 1,768 rows.

## One-time setup (Ethan, local machine)

A separate, isolated Python env for dbt itself, same pattern as
`orchestration/.venv-airflow` (kept apart from the collectors' `uv` workspace
deliberately — dbt's own dependency set is unrelated).

```bash
cd public-company-market-sizing-benchmark
uv venv --python 3.11 transform/.venv-dbt
uv pip install --python transform/.venv-dbt/bin/python "dbt-snowflake"
transform/.venv-dbt/bin/dbt deps --project-dir transform --profiles-dir transform
```

## Running it

Credentials come from the same root `.env` the collectors already use
(`SNOWFLAKE_ACCOUNT` / `SNOWFLAKE_USER` / `SNOWFLAKE_PASSWORD` /
`SNOWFLAKE_ROLE` / `SNOWFLAKE_WAREHOUSE`) via `profiles.yml`'s `env_var()`
calls — never duplicated into a second credential file.

```bash
set -a; source .env; set +a
transform/.venv-dbt/bin/dbt seed --project-dir transform --profiles-dir transform
transform/.venv-dbt/bin/dbt run  --project-dir transform --profiles-dir transform
transform/.venv-dbt/bin/dbt test --project-dir transform --profiles-dir transform
```

## Design notes

- **Append-only RAW, dedup at staging.** Phase 3/4's collectors `INSERT`,
  never `MERGE` — every RAW table carries duplicate rows across repeated
  collector runs by design (confirmed live: `EDGAR_XBRL_FACTS` currently
  carries an exact 2x duplication, `BLS_QCEW_INDUSTRY`/
  `CENSUS_INDUSTRY_RECEIPTS` a 3x). Every staging model dedupes to the
  most-recently-ingested row per its natural key — the one and only place
  this happens.
- **`IS_RESOLVED_PRIMARY = TRUE` is the base**, filtered in
  `stg_edgar__xbrl_facts` per decision 0003's whole reason for landing that
  column.
- **No re-resolution of XBRL tags happens in dbt** — that already happened
  in `collectors/edgar`'s Python code (decision 0003). This layer only
  transforms already-resolved facts.
- Full reasoning, real spot-checked numbers, and known limitations:
  [`docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md`](../docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md).

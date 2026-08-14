# Phase 5 — dbt transform

Two marts on top of Phase 3/4's `MARKET_SIZING_DB.RAW` landing schema, per
decision 0002's methodology and
[`docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md`](../docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md):

| Layer | Models | Materialization | Schema |
|---|---|---|---|
| staging | `stg_edgar__companies`, `stg_edgar__xbrl_facts`, `stg_bls__qcew_industry`, `stg_census__industry_receipts`, `stg_sic_naics_crosswalk` | view | `STAGING` |
| intermediate | `int_edgar_financials_pivoted` | view | `INTERMEDIATE` |
| marts | `mart_comp_financials`, `mart_market_sizing` | table | `MARTS` |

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

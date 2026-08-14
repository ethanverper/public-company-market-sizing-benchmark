# 0005. Phase 5 dbt marts and SIC<->NAICS crosswalk

Date: 2026-08-14
Status: accepted

## Context

Per `docs/roadmap.md`'s Phase 5 and decisions 0002/0003, this phase builds
the transformation layer on top of Phase 3/4's already-resolved
`MARKET_SIZING_DB.RAW` facts: a "comp financials" mart (decision 0002
section 3's four benchmarking categories, computed as real ratios) and a
"market sizing" mart (decision 0002 section 2's two-lens TAM methodology,
including the named Public Market Coverage ratio). No XBRL tag
re-resolution happens here — that already happened in `collectors/edgar`
(decision 0003); this phase filters to `IS_RESOLVED_PRIMARY = TRUE` and
builds on top.

Flagged in the roadmap's own RAID as the single highest silent-error-risk
phase. This decision documents the real project structure, two genuine bugs
found and root-caused while building it, and honest known limitations.

## Decision

### 1. dbt project: `transform/`

A dedicated dbt-snowflake project with its own isolated venv
(`transform/.venv-dbt`, gitignored — same pattern as
`orchestration/.venv-airflow`), profile driven entirely by `env_var()`
against the same root `.env` the collectors already use (no duplicated
credential file). Layering: `staging` (views, one per RAW table, dedup
happens here) -> `intermediate` (one pivot model) -> `marts` (tables,
`mart_comp_financials` + `mart_market_sizing`). `dbt_utils` added as the
one new dependency, for `accepted_range` / `unique_combination_of_columns`
generic tests.

### 2. The real SIC<->NAICS crosswalk (decision 0002's named build artifact)

`seeds/sic_naics_crosswalk.csv` is the actual official Census Bureau
1987-SIC-to-1997-NAICS concordance
(`census.gov/naics/concordances/1987_SIC_to_1997_NAICS.xls`), parsed down to
1,768 real rows (SIC + NAICS + titles + whether the mapping is a "whole" or
"partial" split) — not a single hardcoded SIC-7372-to-NAICS-511210 row. For
SIC 7372 specifically, the official concordance splits it into two partial
NAICS matches: 51121 "Software Publishing" and 334611 "Software
Reproducing". Rather than picking one arbitrarily, `mart_market_sizing`
joins each candidate against the NAICS codes actually present in the
collected BLS/Census raw tables and only 51121 matches (since 511210 is the
only NAICS this project has collected data for) — the correct mapping falls
out of a real join, not a hardcoded tie-break, though a documented,
deterministic tie-break (prefer "whole" over "partial", then most granular
code) exists for the general case where multiple candidates could both
resolve against real downstream data.

**A real, disclosed digit-count/vintage gap**: the crosswalk's NAICS codes
are 1997-vintage (5-digit for this industry, `51121`); BLS/Census's raw
tables use current 2017-vintage codes (6-digit, `511210`). Bridged with a
bidirectional prefix match rather than exact equality — a real source of
matching imprecision on top of decision 0002 section 5's already-named
SIC<->NAICS imprecision, not a new one introduced silently.

### 3. Append-only RAW tables required real dedup at staging — bigger than expected

Confirmed live before building any transform logic: every RAW table carries
duplicate rows from repeated collector runs (Phase 3's own verification run
plus Phase 4's Airflow trigger, both landing the same pull via plain
`INSERT`, never `MERGE`). At the time of this build: `EDGAR_XBRL_FACTS` was
1,618 raw rows / 809 distinct facts (exact 2x); `EDGAR_COMPANIES` 50/25
(2x); `BLS_QCEW_INDUSTRY` and `CENSUS_INDUSTRY_RECEIPTS` 3x each. Every
staging model dedupes to the most-recently-ingested row per its natural key
— documented in each staging model's own doc block, not left implicit.

### 4. Two real bugs found and root-caused (not waved off, not test-threshold-shopped)

**Bug 1 — `stg_edgar__xbrl_facts` uniqueness violation on (cik,
canonical_concept, period_end).** Root cause, confirmed by direct query
against the underlying RAW rows: 2U, LLC (CIK 1459417) reports its FY2017
`NetIncomeLoss` comparative figure with `period_start = 2017-01-02` in its
FY2017 10-K (filed 2018-02-27, accession `0001047469-18-001109`) but
`period_start = 2017-01-01` in its FY2019 10-K's two-year-back comparative
column (filed 2020-02-28, accession `0001459417-20-000003`) — same real
fiscal year, same `period_end`, same value (-$29,423,000), a genuine
one-day-different start date in the company's own XBRL tagging.
`xbrl_concepts.resolve_concept` groups facts by the exact `(start, end)`
tuple as period identity (correct behavior per its own docstring — this is
not a Phase 3 bug), so this legitimately produces two distinct
`IS_RESOLVED_PRIMARY = TRUE` rows once you only group by `period_end`. This
is a genuine XBRL-adjacent surprise this Phase 5 build surfaced that Phase
3's own test suite never exercised (Phase 3 never grouped only by
`period_end`). **Fix**: `stg_edgar__xbrl_facts`'s dedup key changed from
`(cik, canonical_concept, xbrl_tag, period_end, accession_number)` to `(cik,
canonical_concept, period_end)`, keeping the most-recently-*filed* value —
the same "latest filing wins" rule `xbrl_concepts._latest_per_period`
already applies one level down, applied one level up here. Verified: the
uniqueness test now passes with the real fix in place, not a loosened
assertion.

**Bug 2 — `mart_comp_financials.operating_margin` accepted-range failure.**
Root cause, confirmed by querying the actual outlier rows: 1606 Corp. (CIK
1877461), a real micro-cap shell filer already in this project's matched
universe, with FY2022-2024 revenue of $1,603 / $7,195 / $13,944 — a few
thousand dollars. Dividing a moderate-dollar operating loss by a
near-zero revenue denominator produces mathematically correct but
economically meaningless margins (as low as -101,059%). **This is not a
calculation bug** — decision 0002 section 3 (issue-tree node B1) explicitly
anticipates exactly this case ("shells with immaterial revenue") and names
a revenue floor as the intended exclusion mechanism, which
`mart_comp_financials.meets_peer_set_criteria` already computes. **Fix**:
scoped the `gross_margin` / `operating_margin` / `asset_turnover`
`accepted_range` tests to `meets_peer_set_criteria = true` rows only (via
each test's `config.where`), rather than widening the bounds to
accommodate shell-company noise or filtering shells out of the mart
entirely. Verified against real data: every peer-eligible row's actual
range is gross margin [34.9%, 74.4%], operating margin [-96.4%, 22.0%],
asset turnover [0.37, 0.84] — comfortably inside the original bounds; the
test now catches a real bug (wrong join, wrong sign, wrong unit) without
rejecting legitimate shell-company data the mart is designed to keep
(disclosed via the flag, not silently dropped).

### 5. `mart_comp_financials` design choices

- **Base filter**: `int_edgar_financials_pivoted`, itself built on
  `stg_edgar__xbrl_facts`'s `IS_RESOLVED_PRIMARY = TRUE` rows only — per the
  task's explicit instruction and decision 0003's whole reason for landing
  that column.
- **`gross_profit`**: uses the directly-tagged `GrossProfit` XBRL fact where
  disclosed (64 of the resolved-revenue universe), else derived as
  `revenue - cost_of_revenue` when both resolve but no explicit tag exists
  (confirmed live: ACI Worldwide has no `GrossProfit` fact in its XBRL
  history at all, but `Revenues` and `CostOfGoodsAndServicesSold` both
  resolve every year). This is an accounting identity, not an estimate —
  `GrossProfit`'s own XBRL definition *is* revenue minus COGS — so this does
  not violate decision 0002's "exclude rather than guess" default.
  `gross_profit_is_derived` discloses which path was used per row.
- **`meets_peer_set_criteria`**: decision 0002 B1's revenue-floor
  (>= $1M) and filing-freshness (10-K within 18 months) rules, computed as a
  disclosed flag rather than an applied filter — every filer/period stays in
  the mart. Real-data validation: 2U, LLC (CIK 1459417) — a real filer with
  $945M+ FY2023 revenue, well above the floor — is still flagged
  `meets_peer_set_criteria = FALSE` because its most recent 10-K was filed
  2024-03-06, more than 18 months before this pipeline's build date
  (real-world-consistent: 2U filed for Chapter 11 reorganization in 2024 and
  stopped filing 10-Ks). This is exactly the "survivorship bias" /
  "stale-filer" exclusion decision 0002 section 5 names, verified working
  against real data, not a synthetic case.
- **Peer median/quartile statistics are explicitly out of scope for this
  mart** — decision 0002 section 3 assigns that computation to Phase 6
  (`quant-analyst`), which consumes `meets_peer_set_criteria` as its input
  filter. This mart provides per-company ratios and the eligibility flag; it
  does not compute cross-company statistics.

### 6. `mart_market_sizing` design choices

- Grain: one row per `(sic, fiscal_year)`, every fiscal year present in the
  matched universe (not pre-collapsed to "the latest year") — lets Phase
  6/8/9 choose "most recent complete year" themselves.
- Lens 2's headline is Census (`ecnbasic` receipts) per decision 0002's
  stated source priority; BLS QCEW (own_code = `5`, private-sector only —
  decision 0002 Lens 2 is "public and private", not government) is landed as
  supplementary employment-scale context, not swapped in as the ratio
  denominator, since BLS QCEW measures wages/establishments, not receipts.
- `pct_segment_sourced` is landed as `0.0` for every row, explicitly, per
  decision 0003's disclosed scope boundary (Phase 3 cannot retrieve
  segment-level XBRL data) rather than omitted — a real, disclosed 0%, not a
  silently missing column.
- Interpretation bands and investigate-flag thresholds are decision 0002
  section 2's own stated numbers (>70% / 30-70% / <30%; >100% or <10%
  with n>=5), re-derived independently in a singular test
  (`assert_market_sizing_bands_match_decision_0002_thresholds.sql`) rather
  than only schema-level `accepted_values` checked for spelling.

## Verification

`dbt run` + `dbt test` executed for real against the live
`MARKET_SIZING_DB` Snowflake account (same infrastructure Phases 3-4 already
verified against): 8 models built (6 views, 2 tables — 76 rows in
`mart_comp_financials`, 18 rows in `mart_market_sizing`), **41 of 41 dbt
tests passing**, including 4 singular tests written specifically to
"genuinely exercise" the highest-risk logic (resolved-primary lineage,
Public Market Coverage ratio arithmetic recomputed independently, band/flag
labels re-derived from the raw ratio, cross-mart referential integrity).

**Hand spot-checked against real computed output** (not just that the model
ran without error):
- **ACI Worldwide (CIK 935036) FY2025**: revenue $1,759,782,000, growth
  10.38%, gross margin 48.99% (`gross_profit_is_derived = TRUE`, since ACI
  never tags `GrossProfit`), operating margin 18.75%, net margin 12.88%,
  `rnd_pct_revenue` correctly `NULL` (ACI never tags an R&D concept —
  exclude, not guess), asset turnover 0.567, leverage 0.538 — every figure
  hand-recomputed from the raw resolved XBRL values and matched the mart's
  output exactly.
- **3D Systems Corp (CIK 910638) FY2024**: revenue $440,121,000 (down 9.8%
  YoY), gross margin 37.3% (directly-tagged `GrossProfit`, not derived),
  operating margin -63.0%, net margin -58.1%, SG&A 47.7% of revenue, R&D
  19.6% of revenue, asset turnover 0.72, leverage 1.20 — matched exactly;
  plausible for a company reporting large real losses/impairments in
  FY2023-2024.
- **2U, LLC (CIK 1459417)**: used as the peer-set-eligibility spot-check
  rather than a ratio spot-check (see section 5 above) — real-world-verified
  against the fact that 2U ceased filing 10-Ks after its 2024 Chapter 11
  reorganization.
- **Real market-sizing flag exercised on real data**: SIC 7372, fiscal year
  2012 lands `investigate_flag = 'investigate_comp_set_too_narrow'` (ratio
  0.60%, filer_count = 5) — a real, live instance of decision 0002's own
  named investigation trigger firing, not a synthetic test fixture.

## Consequences

**Honest, disclosed limitation carried forward, not hidden**: Phase 3's
`.env.example` caps `EDGAR_MAX_COMPANIES=25` (a bounded verification-run
sample, alphabetically first ~25 SIC-7372 filers — mostly micro-caps plus
ACI Worldwide and 3D Systems), not a full-universe pull. `mart_market_sizing`'s
computed Public Market Coverage ratios (0.15%-1.06% across all 18 fiscal
years) are correspondingly far below what a real full-universe SIC 7372
pull would show — the ratio *math* and *banding logic* are verified correct
against real data, but the specific ratio *magnitudes* in this project's
current Snowflake state understate what raising `EDGAR_MAX_COMPANIES` and
re-running the collector would produce. This is a Phase 3 scope decision,
not something this phase can or should silently correct.

Also carried forward, not solved here: no segment-level revenue (Phase 3's
disclosed gap, section 2 of decision 0003); Census's `ecnbasic` vintage
(2017) versus EDGAR fiscal years spanning 2008-2025 is a real vintage-lag
mismatch on top of the universe-scope difference decision 0002 already
names — both lenses were never meant to be time-synchronized to begin with,
consistent with decision 0002's own "not meant to converge" framing, but
worth stating plainly rather than leaving implicit; peer median/quartile
benchmarking statistics are Phase 6's job, not computed in either mart here.

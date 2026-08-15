# 0006. Phase 6 benchmarking statistics and TAM confidence methodology

Date: 2026-08-14
Status: accepted

## Context

Per `docs/roadmap.md`'s Phase 6 and decisions 0002/0005, two real gaps
remained after Phase 5: (1) `docs/decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md`
built per-company ratios and a `meets_peer_set_criteria` eligibility flag but
explicitly named peer median/quartile benchmarking statistics as out of
scope — "Phase 6/`quant-analyst`'s job, consuming `meets_peer_set_criteria`";
(2) `mart_market_sizing` computes the Public Market Coverage ratio between
Lens 1 (public-company revenue) and Lens 2 (BLS/Census total-industry
receipts) but never turns that into a stated TAM range with confidence
language, per decision 0002 section 2's "TAM is always reported as a range,
never a bare point figure" requirement. This decision documents both builds,
the real judgment calls made, and live verification against the real
`MARKET_SIZING_DB` Snowflake account.

No XBRL re-resolution or ratio re-derivation happens here — every metric
value and peer-eligibility flag is passed through unchanged from Phase 5's
already-verified `mart_comp_financials`/`mart_market_sizing`. This phase is
purely a statistics/confidence layer on top of those marts, consistent with
`docs/decisions/0005-...md`'s own stated hand-off.

## Decision

### 1. Built as dbt models extending Phase 5's project, not a separate Python module

Justification: Phase 5's marts already live in Snowflake as the canonical
source of per-company ratios and peer-eligibility flags; a `GROUP BY`
aggregation on top of them is exactly what SQL/dbt is for, and building a
second Python analysis layer that re-reads Snowflake would duplicate the
credential-handling and materialization machinery Phase 5 already built and
verified (same `profiles.yml`, same `transform/.venv-dbt`, same
`generate_schema_name` schema convention). It also keeps this project's
established verification pattern intact: `dbt run` + `dbt test` against the
real account, singular tests that "genuinely exercise" the highest-risk
logic — the same discipline `docs/decisions/0005-...md` established and
this decision continues, not a new pattern to learn.

Five new models, in the same staging -> intermediate -> marts layering
Phase 5 established:

| Layer | Model | Materialization | Purpose |
|---|---|---|---|
| staging | `stg_edgar__sic_index` | view | Dedupes `RAW.SEC_SIC_INDEX` (the full known EDGAR SIC->CIK discovery universe) — never staged in Phase 5 because neither of its marts needed it; Phase 6's confidence tier does. |
| intermediate | `int_comp_financials_metrics_long` | view | Unpivots `mart_comp_financials`' nine peer-compared ratios from wide to long form — no arithmetic, pure reshape. |
| marts | `mart_peer_benchmark_stats` | table | Peer p25/median/p75 per `(sic, fiscal_year, metric_name)`, computed only from `meets_peer_set_criteria = TRUE` rows. |
| marts | `mart_comp_peer_benchmark` | table | Every company/period's own metric value placed against its peer group as a quartile label — the actual competitive-benchmarking table. |
| marts | `mart_tam_estimate` | table | Formalizes `mart_market_sizing`'s two lenses into a stated TAM range and a `confidence_tier`. |

### 2. Peer median/quartile statistics: the nine metrics, the eligibility filter, and why quartile labels stay judgment-free

**Population**: only `mart_comp_financials` rows where
`meets_peer_set_criteria = TRUE` (Phase 5's own disclosed flag) contribute to
a peer group's p25/median/p75 — consumed exactly as `docs/decisions/0005-...md`
instructed, not re-derived. Companies that don't meet peer-set criteria (a
shell filer, a stale filer) still get a row in `mart_comp_peer_benchmark`
showing where their own value *would* sit against the eligible peer group,
labeled `is_peer_eligible = FALSE` so a consumer never mistakes "shown for
context" for "counted in the distribution".

**The nine metrics** are exactly decision 0002 section 3's four categories
minus the two items that section explicitly marks as non-peer-compared
(absolute revenue is "context, not a peer-compared ratio"; gross profit in
dollars is the input to gross margin, not itself a ratio):
`revenue_growth_yoy`, `revenue_cagr_3yr` (Growth & Scale); `gross_margin`,
`operating_margin`, `net_margin` (Profitability Waterfall); `sga_pct_revenue`,
`rnd_pct_revenue` (Cost & Investment Intensity); `asset_turnover`,
`leverage_debt_to_equity` (Capital Efficiency & Balance-Sheet Health).

**Quartile-position judgment call**: `quartile_position` (`top_quartile` /
`above_median` / `below_median` / `bottom_quartile`) is deliberately a
*purely statistical* placement against the peer distribution's own cut
points, never a "better/worse" label. This was a genuine call, not the
obvious default: a naive implementation would treat `top_quartile` as
uniformly good, but decision 0002 already frames Category C (cost/investment
intensity) and D's leverage as *descriptive drivers*, not performance
outcomes — top-quartile R&D intensity could mean aggressive strategic
investment, not inefficiency; top-quartile leverage could mean growth
financing, not distress. Baking a directional judgment into the label itself
would be an interpretive call this mart has no basis to make, and would
conflict with this agent's own standing "interpretation, never prescription"
mandate applied to a data layer, not just prose. Category-specific meaning
(when a placement is actually informative about competitive position) is
left to this agent's own written interpretation and Phase 9's deliverable
authoring, which have the context to make that call per-category.

**Low-`n` handling**: `low_n_flag` (`peer_n < 5`) reuses decision 0002
section 3's own stated low-n bar rather than inventing a new threshold — the
same number `mart_market_sizing.investigate_flag` already uses for Lens 1's
filer count.

### 3. TAM range: the two lenses themselves, not an invented confidence pad

Decision 0002 section 2 requires a TAM *range*, driven by "the
segment-vs-total-company apportionment uncertainty and the fiscal-year
vintage spread across the matched filers" — but gives no formula for turning
that into numeric bounds. The generic TAM-methodology default (report a
point estimate, pad it +/-X%) was rejected here: any padding percentage
would have no basis in this project's actual collected data, which is
exactly the "invented precision" this agent's mandate prohibits.

**Real judgment call**: `tam_low`/`tam_high` are `least()`/`greatest()` of
the two lenses already computed by `mart_market_sizing` — Lens 1 (public
company revenue) and Lens 2 (BLS/Census total-industry receipts). This
follows directly from decision 0002's own framing that Lens 1 is a strict
subset of Lens 2 by construction: Lens 1 is a defensible floor ("at least
this much economic activity is evidenced by real public financial
disclosures"), Lens 2 is a defensible ceiling ("the government's own
measured total for this crosswalked industry, public and private combined").
Using `least()`/`greatest()` rather than a hardcoded `lens1=low, lens2=high`
keeps the range well-ordered even in the ratio-greater-than-100% edge case
`mart_market_sizing.investigate_flag` already flags as
`investigate_crosswalk_or_segment_mismatch`.

**`primary_lens`** routes which figure should be presented as "the market"
headline, per decision 0002's own coverage-band-dependent instruction (its
exact words for the `<30%` band: "the deliverable must lead with Lens 2 as
the total-industry figure and present Lens 1 only as the public-filer
subset, not as the market"):

| `coverage_interpretation` | `primary_lens` |
|---|---|
| `public_company_dominated` (>70%) | `lens1_public_filer_aggregate` |
| `meaningful_private_share` (30-70%) | `both_lenses_material` |
| `private_company_dominated` (<30%) | `lens2_total_industry` |
| `no_lens2_data` | `lens1_only_no_crosscheck` |

This column is a structured routing signal for Phase 8/9 to render the
correct headline number — it deliberately contains no narrative prose, since
authoring the actual client-facing sentence is Phase 9's job, not this
mart's, per this project's own phase boundary.

### 4. Confidence tier: making the disclosed sample cap a live, falsifiable input

Decision 0005's own carried-forward limitation — `EDGAR_MAX_COMPANIES=25`
caps a bounded verification-run sample, not a full-universe pull — needed to
become part of the *stated* confidence for any TAM figure, per this
project's Phase 6 task. Two ways this was done, deliberately, rather than
just repeating the static disclosure:

1. **`sample_coverage_ratio`** = `filer_count` (companies actually resolved
   with revenue in a given fiscal year's Lens 1) / `sic_index_total_ciks`
   (the full count of CIKs `stg_edgar__sic_index` discovered for that SIC —
   the real universe before `EDGAR_MAX_COMPANIES` capped how many got a full
   companyfacts pull). This is a live, re-computable measure: if
   `EDGAR_MAX_COMPANIES` is raised and the collector re-run, this ratio
   moves on its own without anyone needing to edit a disclosure sentence.
2. **`confidence_tier`** (`low`/`moderate`/`high`), an explicit, auditable
   rule rather than a black box:
   - `low` if any of: `mart_market_sizing.investigate_flag` fired (Phase
     5's own data-quality signal overrides everything else); no Lens 2
     cross-check resolved; `filer_count < 5` (reusing decision 0002 section
     3's low-n bar again); `sample_coverage_ratio < 0.5`.
   - `high` only if: `filer_count >= 5` AND `sample_coverage_ratio >= 0.9`
     AND no `investigate_flag` AND a Lens 2 cross-check exists.
   - `moderate` otherwise.

## Verification

`dbt run` + `dbt test` executed for real against the live `MARKET_SIZING_DB`
Snowflake account (same infrastructure Phases 3-5 already verified against):
5 new models built (157 rows in `mart_peer_benchmark_stats`, 684 rows in
`mart_comp_peer_benchmark`, 18 rows in `mart_tam_estimate`, plus the two new
staging/intermediate views), and a **full project regression — 67 of 67 dbt
tests passing** (Phase 5's original 41 + 26 new, including two singular
tests written specifically to "genuinely exercise" the highest-risk logic
here, matching `docs/decisions/0005-...md`'s own established pattern):
`assert_peer_benchmark_stats_recomputed_independently.sql` (recomputes
gross-margin p25/median/p75 directly from `mart_comp_financials`, bypassing
the unpivot layer entirely) and `assert_comp_peer_quartile_position_recomputed.sql`
(re-derives every row's quartile label from its own stored peer cut points).
A third singular test, `assert_tam_estimate_range_and_confidence_recomputed.sql`,
independently re-derives `tam_low`/`tam_high`/`confidence_tier` from
`mart_tam_estimate`'s own upstream columns.

**Hand spot-checked against real computed output** (not just that the model
ran without error):

- **TAM estimate, SIC 7372, FY2025 (the most recent fiscal year in the
  mart)**: `lens1_public_company_revenue` = $2,146,684,000 (3 filers),
  `lens2_total_industry_receipts` = $276,234,048,000 (Census, 2017 vintage),
  `coverage_interpretation` = `private_company_dominated`,
  `tam_low` = $2.15B, `tam_high` = $276.2B, `primary_lens` =
  `lens2_total_industry` (correctly leading with the government total-industry
  figure per decision 0002's own instruction for this band, not the thin
  public-filer subset), `sic_index_total_ciks` = 100 (the real, live count
  of CIKs `stg_edgar__sic_index` discovered for SIC 7372),
  `sample_coverage_ratio` = 0.03 (3 of 100 known filers actually resolved
  with financials — the `EDGAR_MAX_COMPANIES=25` cap's real, live effect,
  further thinned by only 3 of the 25 pulled companies having *resolved
  revenue* for FY2025 specifically), `thin_filer_count` = TRUE,
  `limited_sample_coverage` = TRUE, `confidence_tier` = **low**. Every
  driving factor traced by hand against the underlying columns and matched
  the rule in section 4 above exactly.
- **Peer quartile placement, gross margin, SIC 7372, FY2025**: peer group
  is `n=2` — ACI Worldwide, Inc. (CIK 935036, gross margin 48.9908%) and 3D
  Systems Corp (CIK 910638, gross margin 33.8703%), both
  `meets_peer_set_criteria = TRUE`. Hand-computed `percentile_cont` linear
  interpolation for this 2-value ordered set: p25 = 0.33870 + 0.25 x
  (0.48991 - 0.33870) = **0.376504**; median = 0.33870 + 0.50 x 0.15120 =
  **0.414306**; p75 = 0.33870 + 0.75 x 0.15120 = **0.452107** — matched
  `mart_peer_benchmark_stats`' stored values to 6 decimal places exactly
  (0.37650447 / 0.41430559 / 0.45210672). ACI Worldwide's 48.9908% >=
  p75 (45.2107%) -> `mart_comp_peer_benchmark` correctly stores
  `quartile_position = 'top_quartile'`. 3D Systems' 33.8703% < p25
  (37.6504%) -> correctly stores `quartile_position = 'bottom_quartile'`.
  Both hand-verified against the live query output, not asserted.
- **Non-peer-eligible row handled correctly**: 1606 Corp. (CIK 1877461,
  the same real micro-cap shell filer `docs/decisions/0005-...md` already
  spot-checked for its extreme operating-margin ratios) appears in the same
  FY2025/gross_margin query with `metric_value = NULL`,
  `is_peer_eligible = FALSE`, `quartile_position = NULL` — correctly
  excluded from both the peer statistics and its own quartile placement,
  per this model's designed "flag, don't filter, and never fabricate a
  position with no value" behavior.

## Honest, disclosed limitations (not hidden, not solved here)

- **Peer group `n` is genuinely thin on this project's current real data —
  worse than decision 0002's own "n<5 is noisy" bar anticipated.** Every
  fiscal year's `gross_margin` peer group checked (2008-2025) carries
  `peer_n` of 1 or 2, not "5-ish but noisy" — the `EDGAR_MAX_COMPANIES=25`
  sample cap, combined with the 18-month filing-freshness peer-eligibility
  rule, leaves only 1-3 companies passing both bars in any given year for
  SIC 7372. `low_n_flag` correctly fires TRUE on every single peer-group row
  in the live data today; the quartile labels are mechanically correct
  (hand-verified above) but should be read as "this specific 2-company
  comparison," not "where this company sits in its industry" — the same
  honesty this project applied to `mart_market_sizing`'s coverage ratios in
  decision 0005. Raising `EDGAR_MAX_COMPANIES` and re-running the collector
  (a Phase 3 scope decision, not something this phase can or should silently
  correct) is the concrete fix; the statistics *machinery* is verified
  correct against real data, the *sample depth* is the carried-forward
  limitation.
- **`confidence_tier` lands `low` for every fiscal year of this project's
  current SIC 7372 data** — a direct, honest consequence of the same sample
  cap (3% sample coverage at the most recent fiscal year checked above).
  This is the intended behavior, not a bug to fix by loosening the tier
  thresholds: a spuriously "high" or "moderate" confidence label on a
  25-company capped sample would be exactly the false precision this
  agent's mandate prohibits.
- **TAM range width is entirely a function of the coverage-ratio gap, not a
  statistical confidence interval in the formal sense.** `tam_low`/`tam_high`
  answer "what do the two lenses actually say", not "what is the standard
  error of the point estimate" — there is no sampling-distribution basis for
  the latter given this project's data (no repeated samples, a
  crawled-not-randomly-sampled filer universe). This is disclosed explicitly
  here and should be carried into Phase 9's authoring: the range is a
  floor-to-ceiling bracket between two different real measurements, not a
  95%-CI-style statistical range.
- **`quartile_position` does not, and structurally cannot, adjust for
  company size, sub-segment, or business-model differences within a SIC
  code** — two companies sharing a 4-digit SIC code can be meaningfully
  different businesses (decision 0002 already names this as a crosswalk-
  imprecision risk one level up; the same imprecision exists one level down,
  within a single SIC's comp set, and is not newly solved here).
- **No personalized investment, deal, or portfolio-allocation reading of any
  quartile placement or TAM figure is intended or supported** — every output
  here is decision-support analysis for a generic industry-code query, not
  advice about any specific company, security, or transaction. This is the
  same standing hard limit this agent operates under on every project,
  stated explicitly here per that discipline, and is the same interpretation
  boundary Phase 9's deliverable authoring must also respect when narrating
  these numbers.

## Consequences

Phase 8 (`business-intelligence`) now has real, queryable competitive-
benchmarking and TAM-confidence marts to build a dashboard against —
`mart_comp_peer_benchmark` for the benchmarking table decision 0002's
deliverable structure calls for, `mart_tam_estimate` for the market-sizing
headline with its coverage-band-aware primary-lens routing. Phase 9
(`strategy-consultant`) has `primary_lens`, `confidence_tier`, and
`quartile_position` as structured inputs to author the actual MBB-style
narrative against — this decision deliberately stops short of writing that
narrative prose itself, consistent with the phase boundary decision 0002
already drew.

This decision does not touch Phase 3/4's collectors or raw ingestion — no
new data was collected, no XBRL re-resolution happened, and no ratio from
Phase 5's marts was recomputed differently than Phase 5 already computed it.

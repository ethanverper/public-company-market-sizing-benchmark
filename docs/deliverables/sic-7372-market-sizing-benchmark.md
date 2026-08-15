# SIC 7372 — Prepackaged Software: Market Sizing & Competitive Benchmark

FY2025 | Author: `strategy-consultant` | Phase 9 deliverable, authored against the spec in [`docs/decisions/0002-phase2-mece-question-framing-and-deliverable-structure.md`](../decisions/0002-phase2-mece-question-framing-and-deliverable-structure.md) and the real computed output in [`docs/decisions/0006-phase6-benchmarking-statistics-and-tam-confidence-methodology.md`](../decisions/0006-phase6-benchmarking-statistics-and-tam-confidence-methodology.md) / [`docs/decisions/0008-phase8-dashboard-api-and-frontend-architecture.md`](../decisions/0008-phase8-dashboard-api-and-frontend-architecture.md).

Live version of this same result: `GET /api/tam?sic=7372`, `GET /api/benchmark?sic=7372`, `GET /api/interpretation?sic=7372` on the deployed app's `/results?sic=7372` route.

---

## Situation — Question — Governing Thought

**Situation.** Services-Prepackaged Software (SIC 7372, crosswalked to NAICS 511210 "Software Publishing") comprises 100 SEC-registered filers in this pipeline's live EDGAR discovery pass (`stg_edgar__sic_index`), of which 3 have resolved FY2025 financials in `mart_comp_financials` — a real, verification-run-scoped sample (`EDGAR_MAX_COMPANIES=25`), not a full-universe pull. This is benchmarked against Census's 2017-vintage NAICS 511210 industry-receipts baseline of $276.2B.

**Question.** How large is this market, and which of the public players resolved in this sample are structurally positioned ahead of peers?

**Governing thought.** SIC 7372 is a **$276.2 billion industry by Census's own measure**, of which SEC-registered public disclosure evidences only **$2.1 billion (0.8%)** — a private-company-dominated market by construction, not a data gap — and the one real peer comparison this sample supports splits sharply: **ACI Worldwide is a scaled, top-quartile-margin, double-digit-growth incumbent, while 3D Systems is smaller and bottom-quartile**, so the public slice of this industry is not one representative peer group but two structurally different businesses sharing a 4-digit SIC code.

---

## 1. Market Sizing — SIC 7372 is a $276.2B industry per Census, but public filers with resolved FY2025 financials account for just 0.8% of it

- Government data anchors the market: **$276,234,048,000** (Census Economic Census `ecnbasic` receipts series, NAICS 511210 "Software Publishing," 2017 vintage) — the total-industry baseline, public and private combined.
- Public-company aggregate: **$2,146,684,000** across the 3 SEC filers this pipeline resolved with FY2025 revenue — ACI Worldwide, Inc. (CIK 935036), 3D Systems Corp (CIK 910638), and 1606 Corp. (CIK 1877461).
- **Public Market Coverage ratio** (Lens 1 ÷ Lens 2, dollar-based): **≈0.78%**, computed directly from the two hand-verified figures above. This sits well inside the `<30%` band, so the methodology's own routing rule classifies this industry `private_company_dominated` and leads the headline with the $276.2B government total (`primary_lens = lens2_total_industry`), not the thinner public-filer subset — the coverage caveat is baked into the headline, not deferred to a footnote.
- **TAM range: `[ $2.1B — $276.2B ]`** — a floor (public disclosures actually evidence at least this much economic activity) to a ceiling (the government's own measured total). This is not a statistical confidence interval and not averaged into a false midpoint (a `~$139B` single figure would invent precision this data doesn't support) — see Section 3 for why.
- A second, distinct ratio drives *confidence*, not *market size*: `sample_coverage_ratio` = 3 of the 100 known SIC 7372 CIKs this pipeline has discovered (**3%**) — how completely the known filer universe was actually resolved, not how much of total industry revenue public filers represent. Both ratios are small for different reasons; they should not be conflated.

## 2. Competitive Benchmarking — The two peer-eligible filers split sharply on gross margin: ACI Worldwide top-quartile, 3D Systems bottom-quartile

- Only **2 of the 3** resolved filers meet the peer-set eligibility bar (revenue floor, filing freshness within 18 months) — ACI Worldwide and 3D Systems. 1606 Corp, a real micro-cap shell filer, appears in the mart for context but is structurally excluded from the peer distribution (`is_peer_eligible = FALSE`, `metric_value = NULL`, `quartile_position = NULL` — never a fabricated placement).
- **ACI Worldwide, Inc.** (FY2025): revenue $1,759,782,000, +10.38% YoY growth, gross margin **48.99% (`top_quartile`)**, operating margin 18.75%, net margin 12.88%, R&D intensity not disclosed (ACI never tags an R&D XBRL concept — excluded, not guessed), asset turnover 0.567x, debt-to-equity 0.538x. A scaled, profitable incumbent.
- **3D Systems Corp** (FY2025): revenue $386,902,000 (-12.09% YoY, `bottom_quartile`), gross margin **33.87% (`bottom_quartile`)** — down from its own FY2024 gross margin of 37.3% (directly-tagged, not derived) — operating margin -24.83% (`bottom_quartile`), net margin 7.72% (`bottom_quartile`), SG&A 41.70% of revenue (`top_quartile`), R&D 16.81% of revenue (`top_quartile`, n=1 peer group), asset turnover 0.742x (`top_quartile`), debt-to-equity 0.376x (`bottom_quartile`). For context, 3D Systems' FY2024 profile showed revenue $440,121,000 (down 9.8% YoY), operating margin -63.0%, net margin -58.1%, SG&A 47.7% of revenue, R&D 19.6% of revenue — a margin-compression trajectory consistent with, and now confirmed by, FY2025's own full ratio set (independently hand-verified against a live Snowflake query 2026-08-15 — see Appendix C).
- **Peer statistics** (gross margin, FY2025): p25 = 37.65%, median = 41.43%, p75 = 45.21%, computed from an **n=2** peer group. Every fiscal year of SIC 7372's real data (2008-2025) carries a `peer_n` of 1-2 — this is a specific two-company comparison, not a placement within a deep industry distribution, and should be read that way.
- The comp set spans a real quality gap, not just a statistical spread: a scaled, growing, double-digit-margin incumbent and a smaller, margin-challenged peer are genuinely different competitive stories that happen to share one SIC code — a pattern this methodology's `quartile_position` field deliberately reports as a purely statistical placement (never "better/worse"), leaving category-specific interpretation to this deliverable.

## 3. Defensibility & Limitations — This estimate is directional, not audit-grade: a 3-of-100-filer sample and 1-2-company peer groups drive a low confidence tier across the board

- **`confidence_tier = low`** for FY2025 — and for every fiscal year of SIC 7372's real live data, 2008-2025. This is the honest, intended output of the tier rule on this project's current sample, not a bug to be fixed by loosening thresholds.
- **Sample coverage**: `EDGAR_MAX_COMPANIES=25` caps this pipeline's per-run pull to a bounded verification sample, not a full-universe pull. Of the 100 CIKs the collector has discovered under SIC 7372, only 3 resolved FY2025 revenue — a 3% `sample_coverage_ratio`, well under the 90% bar a "high" confidence tier requires, and under the 50% bar that alone would keep the tier out of "low."
- **Peer-group depth**: gross-margin peer statistics rest on `n=2`, below this project's own stated "n<5 is noisy" bar. Quartile placements are mechanically correct (hand-verified to 6 decimal places against the underlying `percentile_cont` interpolation) but read as one specific two-company comparison, not "where this company sits in its industry."
- **No segment-level revenue** is available in this pipeline's current data (`pct_segment_sourced = 0.0` for every fiscal year, a real disclosed gap, not a silently missing column) — TAM Lens 1 uses total-company revenue for all three resolved filers. If a diversified filer with unrelated business lines entered the sample, it would inflate Lens 1 without a segment-isolation mechanism to catch it.
- **TAM range width reflects the gap between two different real measurements** (public disclosure vs. government total), not a statistical margin of error. There is no sampling-distribution basis for a narrower confidence interval given this project's crawled, not randomly sampled, filer universe.
- **Scope, by design**: TAM only, no SAM/SOM (no client-specific segment/geography exists to narrow against in a generic industry-code tool); no valuation multiples (no market-price data source is in scope); private-company share of the industry is structurally invisible to this methodology by construction, not an oversight.
- **This is decision-support for further investigation, not a standalone case for any acquisition, investment, or divestiture decision in SIC 7372.** Every figure in this deliverable is analysis of publicly disclosed financial data for a generic industry-code query — not personalized investment, deal, or portfolio advice about any specific company, security, or transaction.

---

## Key Takeaways

1. Read the **$276.2B Census figure as the market**, not the $2.1B public-filer subset — SEC disclosure captures well under 1% of total industry receipts here, a real, structural fact about this industry (heavily private-company-dominated), not a data-collection shortfall.
2. **Confidence is low across every metric in this deliverable**, and for a stated, auditable reason: a 3-of-100-filer sample (3% coverage) and 1-2-company peer groups, not a flaw in the underlying arithmetic (independently hand-re-derived and verified to 6 decimal places).
3. Of the two peer-eligible filers, **ACI Worldwide is a scaled, profitable, top-quartile-margin incumbent; 3D Systems is smaller and bottom-quartile** on gross margin — worth investigating further as two structurally different businesses, not treating as one representative industry-wide read.
4. **Raising `EDGAR_MAX_COMPANIES` and re-running the collector** is the concrete, named fix for both the thin sample and the thin peer group — a Phase 3 scope decision already flagged, not something this deliverable can or should paper over.

---

## Appendix A — Market-Sizing Methodology Detail

**Lens 1 — Public-Company Revenue Aggregate.** Universe: SEC EDGAR filers whose primary SIC matches 7372. Revenue-source hierarchy (per decision 0002 §2): (1) segment-level revenue where disclosed — not available in this pipeline's current data (`pct_segment_sourced = 0.0` for every row, a disclosed Phase 3 scope gap, not a computed 0%); (2) total-company revenue where primary SIC matches and no segment breakout exists — the path used for all 3 resolved filers this fiscal year; (3) exclude where neither resolves cleanly. Fiscal year: FY2025, the most recent complete year across the matched universe.

| Filer | CIK | FY2025 revenue | Source |
|---|---|---|---|
| ACI Worldwide, Inc. | 935036 | $1,759,782,000 | Total-company revenue (`RevenueFromContractWithCustomerExcludingAssessedTax`) |
| 3D Systems Corp | 910638 | $386,902,000 | Total-company revenue |
| 1606 Corp. | 1877461 | $0 (FY2025; FY2022-2024 revenue was in the low thousands of dollars per decision 0005) | Total-company revenue |
| **Sum (Lens 1)** | | **$2,146,684,000** | |

**Lens 2 — Government Total-Industry Baseline.** Source: Census Economic Census (`ecnbasic`), NAICS 511210 "Software Publishing," 2017 vintage — $276,234,048,000 total receipts across all establishments, public and private. Crosswalked via the official Census Bureau 1987-SIC-to-1997-NAICS concordance (1,768 rows, `transform/seeds/sic_naics_crosswalk.csv`): SIC 7372 splits into two partial NAICS matches (51121 "Software Publishing," 334611 "Software Reproducing"); only 51121 resolves against real data actually collected (511210 is the only NAICS this project's BLS/Census collector has pulled), so the mapping falls out of a real join, not a hardcoded tie-break.

**Reconciliation.** Public Market Coverage ratio = Lens 1 ÷ Lens 2 = $2,146,684,000 ÷ $276,234,048,000 ≈ **0.78%**. Per decision 0002's stated bands (`>70%` public-company-dominated / `30-70%` meaningful private share / `<30%` private-company-dominated), this industry lands firmly in the private-company-dominated band — Lens 1 is a weak TAM proxy on its own, and the deliverable leads with Lens 2 as the total-industry figure accordingly.

## Appendix B — Comp-Set Definition & Exclusions

| Entity | CIK | Included in Lens 1? | Peer-eligible (`meets_peer_set_criteria`)? | Rationale |
|---|---|---|---|---|
| ACI Worldwide, Inc. | 935036 | Yes | Yes | Primary-SIC match, revenue well above the $1M floor, current 10-K filing |
| 3D Systems Corp | 910638 | Yes | Yes | Primary-SIC match, revenue well above the $1M floor, current 10-K filing |
| 1606 Corp. | 1877461 | Yes | **No** | A real micro-cap shell filer (FY2022-2024 revenue $1,603 / $7,195 / $13,944 per decision 0005); shown in the mart for context, correctly excluded from peer statistics rather than silently included as if fully comparable, and correctly excluded from its own quartile placement (`metric_value`/`quartile_position` both `NULL`, never fabricated) |
| Remaining 97 known SIC 7372 CIKs | — | No | — | Not resolved with FY2025 financials in this pipeline's current sample — capped by `EDGAR_MAX_COMPANIES=25` (a bounded verification-run sample, alphabetically-first ~25 filers pulled at Phase 3), further thinned to only those with resolved revenue for this specific fiscal year |
| 2U, LLC | 1459417 | Historical years only | No (as of the most recent filing) | Ceased filing 10-Ks after its 2024 Chapter 11 reorganization; most recent 10-K (filed 2024-03-06) is more than 18 months stale relative to this pipeline's build date — the survivorship-bias/stale-filer exclusion decision 0002 names, verified against a real case, not a synthetic one |

Exclusion classes applied per decision 0002 §3 (issue-tree node B1): non-operating shells with immaterial revenue (1606 Corp, flagged not filtered); stale filers with no 10-K in >18 months (2U, LLC); micro-cap filers below the stated revenue floor (mechanism verified, no current SIC 7372 filer falls in this specific bucket this fiscal year).

## Appendix C — Full Benchmarking Table

The complete nine-metric × company table (`revenue_growth_yoy`, `revenue_cagr_3yr`, `gross_margin`, `operating_margin`, `net_margin`, `sga_pct_revenue`, `rnd_pct_revenue`, `asset_turnover`, `leverage_debt_to_equity`) is served live and in full by `GET /api/benchmark?sic=7372` and the dashboard's Results page — computed directly from `mart_comp_peer_benchmark` / `mart_peer_benchmark_stats`, the same real Phase 6 output this deliverable narrates. Every cell below is now independently hand-verified against a live `select *` on `MARKET_SIZING_DB.MARTS.MART_COMP_PEER_BENCHMARK` (SIC 7372, fiscal_year 2025, CIKs 935036 / 910638 / 1877461), run 2026-08-15 as part of Phase 9's verification pass — all nine metrics × all three filers matched the values already served by the live API/dashboard exactly, with no discrepancy found:

| Metric | ACI Worldwide (FY2025) | 3D Systems (FY2025) | 1606 Corp (FY2025) | Peer p25 / median / p75 |
|---|---|---|---|---|
| `gross_margin` | 48.99% (`top_quartile`) | 33.87% (`bottom_quartile`) | NULL (not peer-eligible) | 37.65% / 41.43% / 45.21% (n=2) |
| `revenue_growth_yoy` | +10.38% (`top_quartile`) | -12.09% (`bottom_quartile`) | -100.00% (`bottom_quartile`, not peer-eligible) | -6.47% / -0.86% / 4.76% (n=2) |
| `revenue_cagr_3yr` | +7.37% (`top_quartile`) | -10.41% (`bottom_quartile`) | NULL (not peer-eligible) | -5.97% / -1.52% / 2.92% (n=2) |
| `operating_margin` | 18.75% (`top_quartile`) | -24.83% (`bottom_quartile`) | NULL (not peer-eligible) | -13.94% / -3.04% / 7.85% (n=2) |
| `net_margin` | 12.88% (`top_quartile`) | 7.72% (`bottom_quartile`) | NULL (not peer-eligible) | 9.01% / 10.30% / 11.59% (n=2) |
| `sga_pct_revenue` | 8.11% (`bottom_quartile`) | 41.70% (`top_quartile`) | NULL (not peer-eligible) | 16.51% / 24.90% / 33.30% (n=2) |
| `rnd_pct_revenue` | NULL (never tagged — excluded, not guessed) | 16.81% (`top_quartile`) | NULL (not peer-eligible) | single-company value only (n=1) |
| `asset_turnover` | 0.567x (`bottom_quartile`) | 0.742x (`top_quartile`) | 0.000x (`bottom_quartile`, not peer-eligible) | 0.610x / 0.654x / 0.698x (n=2) |
| `leverage_debt_to_equity` | 0.538x (`top_quartile`) | 0.376x (`bottom_quartile`) | -0.927x (`bottom_quartile`, not peer-eligible) | 0.416x / 0.457x / 0.498x (n=2) |

1606 Corp's non-`gross_margin`/`operating_margin`/`net_margin`/`revenue_cagr_3yr` cells still receive a mechanical `quartile_position` even though `is_peer_eligible = FALSE` for this shell filer (a real property of how `mart_comp_peer_benchmark` computes quartiles independent of the peer-eligibility flag) — read those placements as context, not as this company being treated as a genuine peer.

## Appendix D — Methodology & Limitations (full)

- **XBRL tag-normalization**: a documented fallback hierarchy (segment revenue → total-company revenue → exclude, never guess), applied uniformly; gross profit uses the directly-tagged `GrossProfit` concept where disclosed, else derived as `revenue - cost_of_revenue` (an accounting identity, not an estimate) where both resolve. ACI Worldwide never tags `GrossProfit` directly (derived); 3D Systems tags it directly in FY2024 at least.
- **No valuation multiples** (P/E, EV/EBITDA, EV/Revenue) — no market-price/shares data source is named in this project's scope (SEC EDGAR + BLS/Census only).
- **Fiscal-year / vintage mismatch**: Census's `ecnbasic` receipts are 2017-vintage; EDGAR fiscal years in this mart span 2008-2025. The two lenses were never meant to be time-synchronized — they measure different things (a snapshot total vs. an evolving public-filer aggregate) by design, not a data-quality defect.
- **SIC↔NAICS crosswalk imprecision**: the 1987-SIC-to-1997-NAICS concordance splits SIC 7372 across two NAICS candidates; only one resolves against this project's actually-collected data. A bounded, real source of matching error, not eliminated by this methodology.
- **Comp-set survivorship bias**: only currently-SEC-registered, non-stale filers are visible in the peer-eligible set; recently delisted, acquired, or reorganized players (e.g., 2U, LLC post-Chapter-11) silently drop from the universe.
- **Low-`n` peer-quartile noise**: every fiscal year of SIC 7372's real data carries `peer_n` of 1-2 — worse than this project's own stated "n<5 is noisy" bar anticipated, a direct, disclosed consequence of `EDGAR_MAX_COMPANIES=25` combined with the 18-month filing-freshness rule.
- **Sample-cap disclosure**: `EDGAR_MAX_COMPANIES=25` bounds a verification-run sample, not a full-universe pull. `sample_coverage_ratio` makes this a live, re-computable figure (3% today) rather than a static disclosure that would go stale once the cap is raised.
- **No personalized investment, deal, or portfolio-allocation reading** of any figure in this deliverable is intended or supported — this is decision-support analysis for a generic industry-code query, never advice about a specific company, security, or transaction.
- **This deliverable's own authoring constraint, and its later closure**: the original Phase 9 authoring session had no live Snowflake query access; every number in that pass traced to a real figure already hand-verified and disclosed in `docs/decisions/0002-...md`, `0003-...md`, `0005-...md`, `0006-...md`, `0007-...md`, `0008-...md`, or the committed backend/frontend test suites (`app/tests/test_api.py`, `frontend/src/lib/format.test.ts`) — never a number invented to fill a gap in this template. The one disclosed gap that pass left open (Appendix C's non-gross-margin cells for 3D Systems/1606 Corp) was closed 2026-08-15 in a follow-up verification pass with live Snowflake access: a direct `select *` against `MARKET_SIZING_DB.MARTS.MART_COMP_PEER_BENCHMARK` and `MART_COMP_FINANCIALS` confirmed every cell matched the live API/dashboard exactly, with no discrepancy found.

## Appendix E — Sources & Data Vintage

- **SEC EDGAR** company-facts/XBRL API — SIC 7372 filer universe (100 known CIKs, `stg_edgar__sic_index`), FY2025 resolved financials for 3 filers (ACI Worldwide CIK 935036, 3D Systems CIK 910638, 1606 Corp CIK 1877461).
- **Census Bureau** Economic Census, `ecnbasic` receipts series, NAICS 511210 "Software Publishing," 2017 vintage — $276,234,048,000 total receipts, 13,371 establishments.
- **BLS QCEW** — NAICS 511210 (via BLS's 2-digit sector-51 fallback) establishment/wage counts, supplementary employment-scale context only (not the Lens 2 denominator, which is Census receipts).
- **SIC↔NAICS crosswalk**: Census Bureau's official 1987-SIC-to-1997-NAICS concordance (`census.gov/naics/concordances/1987_SIC_to_1997_NAICS.xls`), 1,768 rows, `transform/seeds/sic_naics_crosswalk.csv`.
- **Pipeline vintage**: figures reflect the pipeline's state as of Phase 6/8's live verification (2026-08-14/15) — collector runs against `EDGAR_MAX_COMPANIES=25`, `EDGAR_TARGET_SIC=7372`.

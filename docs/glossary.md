# public-company-market-sizing-benchmark — Project Glossary

Every project-specific term explained in this project's Learning section
(`/learning`) and in-app Glossary (`/glossary`), archived here as the source
of truth per `educator`'s standing glossary-maintenance mandate. The live
in-app version (`frontend/src/pages/Glossary.tsx`) is what a visitor to the
deployed dashboard actually sees — this file is the durable record. General
finance/consulting terms shared across projects (Sharpe ratio, MECE more
broadly, etc.) also get logged in
[Cowork OS's portfolio-wide glossary](../../../../docs/glossary.md); the
entries below are scoped to how *this project specifically* implements or
applies each term.

Every real number below traces to a figure already hand-verified in
decisions [0002](decisions/0002-phase2-mece-question-framing-and-deliverable-structure.md),
[0003](decisions/0003-phase3-collector-architecture-and-xbrl-normalization.md),
[0005](decisions/0005-phase5-dbt-marts-and-sic-naics-crosswalk.md),
[0006](decisions/0006-phase6-benchmarking-statistics-and-tam-confidence-methodology.md),
or [0009](decisions/0009-phase9-answer-first-deliverable-authoring.md), or to
the exact SQL in `transform/models/marts/*.sql` — see
[0010](decisions/0010-phase10-learning-and-glossary-content-plan.md) for the
full content decomposition plan and re-verification pass.

Entry format:
```
### <Term>
**Plain language:** ...
**Technical:** ...
**Where it shows up here:** ...
```

## Market-Sizing & Benchmarking Methods

### TAM (Total Addressable Market)
**Plain language:** Roughly how big an entire industry is in dollar terms — the whole pie, not the slice any one company could realistically capture.
**Technical:** This project reports TAM only, never SAM/SOM — SAM/SOM narrow TAM against a specific client's own geography/segment/capability reach, and this tool has no client, only a generic industry-code query, so narrowing would mean inventing a fictional client with no real basis (decision 0002 §2's binding scope call). Built as a range (`tam_low`/`tam_high`), never a bare point figure.
**Where it shows up here:** The `RangeBracket` headline on Results (`[ $2.1B — $276.2B ]` for SIC 7372 FY2025); `mart_tam_estimate`.

### Two-lens TAM methodology (Lens 1 / Lens 2)
**Plain language:** Two independent, real ways of estimating market size, deliberately not expected to agree — a bottom-up count of public companies' own revenue, and a top-down government total for the whole industry.
**Technical:** Lens 1: sum of SEC EDGAR-registered filers' revenue for the queried code. Lens 2: BLS/Census total-industry receipts for the crosswalked NAICS code, public and private combined. Lens 1 is a strict subset of Lens 2 by construction, so a wide gap is the informative output, not an error to reconcile (decision 0002 §2).
**Where it shows up here:** `mart_market_sizing`/`mart_tam_estimate`; SIC 7372 FY2025 real figures: Lens 1 $2,146,684,000 (3 filers), Lens 2 $276,234,048,000 (Census NAICS 511210, 2017 vintage).

### Public Market Coverage ratio
**Plain language:** What fraction of a whole industry's economic activity is actually visible through public-company disclosure — SIC 7372's real answer is well under 1%.
**Technical:** Lens 1 ÷ Lens 2, banded and interpreted per `mart_market_sizing.sql`'s exact case statement: `> 0.70` → `public_company_dominated`; `>= 0.30` → `meaningful_private_share`; else `private_company_dominated`. Flags: ratio `> 1.00` → `investigate_crosswalk_or_segment_mismatch`; ratio `< 0.10` with `filer_count >= 5` → `investigate_comp_set_too_narrow`.
**Where it shows up here:** SIC 7372 FY2025 real ratio: 0.777090% → `private_company_dominated`, no investigate flag (real `filer_count=3 < 5`). The Public Market Coverage trend chart on Results; the interactive `CoverageRatioExplorer` on Learning.

### Confidence tier
**Plain language:** A plain low/moderate/high label on how much to trust a given TAM estimate, computed from an auditable rule — never a black-box gut call.
**Technical:** `low` if any of: an investigate flag fired, no Lens 2 cross-check, `filer_count < 5`, or `sample_coverage_ratio < 0.5`. `high` only if `filer_count >= 5` AND `sample_coverage_ratio >= 0.9` AND no investigate flag AND a Lens 2 cross-check exists. `moderate` otherwise (decision 0006 §4).
**Where it shows up here:** SIC 7372 lands `low` for every real fiscal year checked — the honest, intended output of the rule on this project's real sample, not a bug. The `ConfidenceChip` on every Results range; `mart_tam_estimate.confidence_tier`.

### Sample coverage ratio
**Plain language:** A different small number from the Public Market Coverage ratio — this one measures how much of the known universe of public filers this pipeline actually resolved, not how big the dollar figure is.
**Technical:** `filer_count` (companies with resolved revenue) ÷ `sic_index_total_ciks` (the full known EDGAR SIC universe). SIC 7372 FY2025: 3 ÷ 100 = 0.03 — a direct, live, re-computable measure of the `EDGAR_MAX_COMPANIES=25` collector cap's real effect (decision 0006 §4). Deliberately kept distinct from the Public Market Coverage ratio despite both being small numbers — decision 0009 §3's own real risk-catch.
**Where it shows up here:** Stated directly under the TAM headline on Results ("3 of 100 known filers resolved").

### Peer quartile placement (`percentile_cont`)
**Plain language:** Where one company's own ratio sits relative to its real peer group's spread — deliberately never labeled "better" or "worse," just a statistical position.
**Technical:** Linear-interpolation percentiles (`percentile_cont`) compute a peer group's p25/median/p75; per `mart_comp_peer_benchmark.sql`'s exact case statement, a value `>= p75` is `top_quartile`, `>= median` is `above_median`, `>= p25` is `below_median`, else `bottom_quartile` (ties go to the higher band). Deliberately not colored red/green — top-quartile R&D intensity could mean aggressive investment, not inefficiency (decision 0006 §2).
**Where it shows up here:** Gross margin, SIC 7372 FY2025, n=2: p25=37.6504%, median=41.4306%, p75=45.2107% — ACI Worldwide 48.99% → `top_quartile`, 3D Systems 33.87% → `bottom_quartile`. `PeerDistributionStrip` on Results; the interactive `QuartilePositionExplorer` on Learning.

### Peer-set eligibility (`meets_peer_set_criteria`)
**Plain language:** A disclosed flag, not a hidden filter, marking which companies are stable and substantial enough to count toward a fair peer comparison.
**Technical:** Revenue ≥ $1M and a 10-K filed within the last 18 months (decision 0002 §3, node B1). A shell filer (1606 Corp) or a stale filer (2U, LLC, post-Chapter-11) still gets a row in every mart — shown for context with `is_peer_eligible = FALSE`, never silently dropped or given a fabricated placement.
**Where it shows up here:** `mart_comp_financials.meets_peer_set_criteria`; 1606 Corp's dashed, non-eligible marker on the peer-benchmarking table.

### MECE (Mutually Exclusive, Collectively Exhaustive)
**Plain language:** A way of splitting a big question into smaller pieces so that nothing is covered twice and nothing is left out.
**Technical:** A decomposition standard: mutually exclusive means no two branches overlap; collectively exhaustive means the branches, together, cover the entire original question. This project's root question splits into exactly three MECE branches — Market Sizing, Competitive Benchmarking, Defensibility & Limitations (decision 0002 §1).
**Where it shows up here:** The `IssueTreeDiagram` on Learning; the full tree in decision 0002.

### Issue tree
**Plain language:** The actual diagram a MECE decomposition produces — a root question branching into sub-questions, each of which branches further until every leaf is a concrete, answerable task.
**Technical:** A hierarchical decomposition used in strategy consulting to structure analysis before any data collection begins. This project's own tree has three top-level branches (A/B/C), each with 3-4 leaf-level questions that became concrete build tasks for Phases 3-9.
**Where it shows up here:** Learning's MECE card; the full spec in decision 0002 §1.

### Pyramid Principle
**Plain language:** Write the answer first, then the reasons — never build up to a conclusion at the end the way a mystery novel would.
**Technical:** Barbara Minto's structure for consulting communication: a governing thought (the synthesized answer) at the top, supported by action-titled sections (not generic headers) beneath it, backed by a MECE-organized appendix for full detail. Applied here to both the standalone deliverable and the in-app Interpretation section.
**Where it shows up here:** The governing thought and three action-titled sections on Results' Interpretation section (decision 0009); the real worked example on Learning.

### SCR (Situation-Complication/Question-Resolution)
**Plain language:** A three-beat way to open an analysis: here's the agreed situation, here's the real question it raises, here's the answer.
**Technical:** The sentence-level companion to the Pyramid Principle — this project uses the SQR variant (Situation, Question, Resolution) since it answers a question rather than diagnosing a problem (decision 0002 §4).
**Where it shows up here:** The Situation/Question/Governing Thought fields on Results' Interpretation section (`app/content/interpretation.py`).

### Action title
**Plain language:** A section heading that states the actual finding, not a generic label — the reader learns something just from reading the heading.
**Technical:** A Pyramid Principle convention: "SIC 7372 is a $276.2B industry per Census, but public filers account for just 0.8% of it" is an action title; "Market Sizing Results" is not, because it names no finding.
**Where it shows up here:** Every finding heading on Results' Interpretation section.

## XBRL & SEC Data Concepts

### XBRL (eXtensible Business Reporting Language)
**Plain language:** The structured, machine-readable format public companies use to tag every number in their SEC filings — revenue, expenses, assets — so software can read a 10-K without a human parsing prose.
**Technical:** An XML-based standard; each disclosed fact carries a taxonomy "tag" (e.g. `Revenues`) plus a fiscal period and value. The same real-world line item can be tagged under different taxonomy elements across companies and years — the entire reason this project's tag-fallback resolver exists.
**Where it shows up here:** Every dollar figure on this dashboard originates as an XBRL fact ingested by `collectors/edgar`.

### Canonical concept / tag-fallback resolver
**Plain language:** This project's own translator: it takes whichever specific XBRL tag a company happened to use in a given year and maps it to one stable, comparable line item (like "revenue") across every company and year.
**Technical:** For each of 12 canonical concepts, an ordered candidate-tag list is walked per fiscal period (grouped by true `(start, end)` dates, not SEC's own `fy` label) — the first tag with data for that specific period wins, correctly handling a company that switches tags mid-history (decision 0003).
**Where it shows up here:** `collectors/common/.../xbrl_concepts.py`. Real worked example: Apple's own revenue tag lineage — `SalesRevenueNet` (through FY2015) → `Revenues` (FY2016) → `RevenueFromContractWithCustomerExcludingAssessedTax` (FY2017+), all 19 real fiscal years (FY2007-2025) resolved. Two real downstream bugs this exact resolver's logic hit and were fixed against real data (decision 0005 §4): 2U, LLC's one-day XBRL period-identity mismatch; 1606 Corp's near-zero-denominator shell-filer margin.

### IS_RESOLVED_PRIMARY
**Plain language:** A flag marking which of possibly several observed values for the same fact is the one this project actually uses — every other observed value stays in the data, just not selected.
**Technical:** A boolean column on every landed XBRL fact row; `RESOLUTION_RANK` records the candidate-tag priority order alongside it. Every dbt mart downstream filters to `IS_RESOLVED_PRIMARY = TRUE` — the resolution decision happens once, at collection time, never re-derived in the transformation layer (decision 0003 §1).
**Where it shows up here:** `RAW.EDGAR_XBRL_FACTS`.

### SIC ↔ NAICS crosswalk
**Plain language:** A translation table between two different U.S. government industry-classification systems — needed because EDGAR classifies companies by SIC and BLS/Census classify industries by NAICS.
**Technical:** The real, official Census Bureau 1987-SIC-to-1997-NAICS concordance (1,768 rows), joined against current-vintage (2017) 6-digit NAICS codes via a bidirectional prefix match. SIC 7372 splits into two partial NAICS matches; the correct one falls out of a real join against actually-collected BLS/Census data, not a hardcoded tie-break (decision 0005 §2).
**Where it shows up here:** `seeds/sic_naics_crosswalk.csv`; `stg_sic_naics_crosswalk`.

### 10-K / EDGAR company-facts API
**Plain language:** A 10-K is a public company's annual report filed with the SEC; EDGAR's company-facts API is the free, no-key-required way to pull every XBRL fact a company has ever disclosed, in one JSON call per company.
**Technical:** `data.sec.gov/api/xbrl/companyfacts/CIK##########.json`. No authentication — only a compliant `User-Agent` header per SEC's fair-access policy. Returns entity-total facts only, not segment-axis-tagged dimensional data (decision 0003 §2).
**Where it shows up here:** `collectors/edgar`.

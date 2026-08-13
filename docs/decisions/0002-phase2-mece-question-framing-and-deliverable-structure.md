# 0002. Phase 2 MECE question framing and deliverable structure

Date: 2026-08-13
Status: accepted

## Context

Per `docs/roadmap.md`'s Phase 2 (`strategy-consultant`, not blocked by Phase 1's pending API-key/infrastructure setup), this project needs its actual business question MECE-framed *before* Phase 3's collectors, Phase 5's dbt marts, and Phase 6's market-sizing/benchmarking methodology get built — so the eventual pipeline answers a well-structured question instead of an arbitrary one. "What's the market size and how do we compare to peers" (the shortlist's shorthand) is not itself a MECE-structured question; this decision applies `consulting-frameworks`' structuring (MECE/issue trees), strategy (TAM/SAM/SOM), and communication (Pyramid Principle/SCR/action titles) references to turn it into one, plus a concrete, implementable market-sizing methodology spec and benchmarking dimension set, plus the target deliverable's actual structure.

This decision is the spec Phases 3–6 build against and the shape Phase 9 authors against once real data exists. No data collection, modeling, or dashboarding happens in this phase — this is framing only.

## Decision

### 1. The issue tree (MECE decomposition of the governing question)

**Root question**: *For an arbitrary user-selected industry code (SIC or NAICS), what is the defensible market-sizing-and-competitive-benchmarking answer, built from public SEC EDGAR/XBRL and BLS/Census data?*

This decomposes into three MECE branches — not two. The shortlist's shorthand ("market size" + "how we compare to peers") only covers the *substantive* content; a genuinely **defensible** answer also requires an explicit account of how much to trust it, which is a distinct question, not a caveat bolted onto the other two. Confirmed MECE (ME: aggregate-market-size, peer-relative-comparison, and confidence-in-the-method are three non-overlapping question types, even though they draw on the same underlying XBRL/BLS/Census data; CE: nothing in the project's own definition-of-done — TAM, benchmarking table, stated methodological limits — falls outside these three):

```
What is the defensible market-sizing-and-benchmarking answer for industry code X?
├── A. Market Sizing — how large is this industry, and how is that bounded?
│   ├── A1. What is "the market" bounded to for this code? (segment/scope definition)
│   ├── A2. What does the top-down government baseline say? (BLS/Census industry receipts)
│   ├── A3. What does the bottom-up public-comp aggregate say? (XBRL segment/company revenue)
│   └── A4. How do A2/A3 reconcile, and what range/confidence results?
├── B. Competitive Benchmarking — how do the named public comps compare to each other?
│   ├── B1. Who belongs in the comp set, and who is validly excluded?
│   ├── B2. On which financial dimensions do comps get compared, and why those?
│   ├── B3. Where does each comp stand vs. peer median/quartile on each dimension?
│   └── B4. Which comps/dimensions are genuine outliers, and what does that imply?
└── C. Defensibility & Limitations — how much should the reader trust A and B?
    ├── C1. Where does precision genuinely end? (tag-normalization noise, segment-vs-total-company apportionment, fiscal-year misalignment)
    ├── C2. What confidence/precision language is used for the headline TAM? (point vs. range)
    └── C3. What is out of scope by design? (private-company share, non-XBRL filers, valuation multiples)
```

Quality check applied: root question is precise and answerable; each of A/B/C is MECE with its siblings (A sizes the aggregate, B compares relative position within it, C states trust in the method — none overlaps another); answering A+B+C fully answers the root; each leaf is specific enough to be a concrete build task for `developer`/`quant-analyst`, not a research essay. Branch C is the one most first-pass framings drop entirely (or leave as an afterthought caveat) — the roadmap's own RAID already flags this discipline as standing practice for this agent, and the issue tree makes it a first-class branch instead of a bolt-on, which is what carries the "directional, not audit-grade" honesty into the deliverable structure by construction rather than as an add-on.

### 2. Market-sizing methodology spec (for Phase 6, `quant-analyst`)

**Framework-selection call**: this is a **TAM-only** tool, not TAM/SAM/SOM. Classic TAM/SAM/SOM narrows a *specific client's* addressable opportunity (SAM = TAM filtered by that client's geography/segment/capability reach; SOM = the realistic share that client can capture). This tool has no client — it sizes an entire industry for an arbitrary code a generic user selects, with no company-specific go-to-market inputs to narrow against. Forcing a SAM/SOM output here would mean inventing a fictional "client" and fictional capture-share assumptions with no real basis — exactly the kind of invented precision this agent's mandate prohibits. **Decision: report TAM only, state explicitly in the deliverable why SAM/SOM don't apply, and note it as a real v2 extension path** (a future version could accept a user-specified target segment/geography narrowing to produce SAM against a stated hypothetical entrant — not v1 scope). This is the one real framework-selection judgment call in this phase worth flagging explicitly to `pm`/`quant-analyst`.

**Two lenses, and — critically — they are not meant to converge.** The skill's generic TAM best practice ("if top-down and bottom-up are within 20%, confidence is reasonable") assumes both lenses estimate the *same* quantity. Here they don't: Lens 1 is a strict subset of Lens 2 by construction (public filers are a subset of all industry participants, public + private). Treating a large gap between them as an error to reconcile would be a methodological mistake — the gap itself is the informative output.

- **Lens 1 — Public-Company Revenue Aggregate (primary reported TAM)**
  - Universe: SEC EDGAR-registered filers whose classification matches the queried code, via a documented SIC↔NAICS crosswalk (Census's official concordance) since EDGAR classifies by SIC and BLS/Census by NAICS — this crosswalk is a concrete, named build artifact for Phase 5, not an implicit assumption.
  - Revenue-source fallback hierarchy (stated explicitly because this is exactly the tag-normalization problem the roadmap flags as highest-risk):
    1. Segment-level revenue (XBRL `SegmentReportingDisclosureTextBlock` / segment-axis-tagged `Revenues`) where a company discloses a segment matching the queried industry — use the segment figure, not total-company revenue, to avoid inflating TAM with unrelated business lines from diversified filers.
    2. Total company revenue where the filer's *primary* SIC matches and no segment breakout exists.
    3. Exclude (do not estimate/guess) where neither condition holds cleanly. The honest default under ambiguity is under-count, never a silent guess that could inflate the headline number.
  - Time window: most recent fiscal year with complete filings across the matched universe; fiscal year stated explicitly in every output, never silently mixed across companies with different fiscal year-ends.
  - Output: sum across the matched universe, tagged with `n` (filer count) and the % of that sum sourced from segment-level vs. total-company revenue (a real, disclosed data-quality metric, not hidden).

- **Lens 2 — Government Total-Industry Baseline (cross-check, not the headline number)**
  - Source: Census Economic Census / County Business Patterns receipts (or BLS series where more current) for the crosswalked NAICS code — total receipts across *all* establishments, public and private.

- **Reconciliation — the "Public Market Coverage" ratio**: report Lens 1 ÷ Lens 2 as its own named, interpreted figure, not a hidden intermediate calc:
  - **>70%**: industry is public-company-dominated; Lens 1 is a reasonably tight TAM proxy.
  - **30–70%**: meaningful private-market share exists; Lens 1 materially understates total industry opportunity — state this plainly, don't let the reader assume Lens 1 is the whole market.
  - **<30%**: industry is private-company-dominated; Lens 1 is a weak TAM proxy on its own — the deliverable must lead with Lens 2 as the total-industry figure and present Lens 1 only as "the public-filer subset," not as "the market."
  - **Flag conditions requiring investigation before publishing, not silent pass-through**: ratio >100% (industry-code/crosswalk mismatch, most likely a segment misclassification inflating Lens 1); ratio <10% with a non-trivial filer count (comp-set matching is probably too narrow, or the industry is dominated by small/private participants the tool structurally cannot capture).

- **Precision language**: TAM is always reported as a **range**, never a bare point figure — driven by the segment-vs-total-company apportionment uncertainty and the fiscal-year vintage spread across the matched filers. Every TAM figure carries, inline (not footnoted): fiscal year, filer count (`n`), % segment-sourced vs. total-company-sourced, and the coverage ratio. This directly implements the skill's "false precision" quality check and the project's own standing "directional, not audit-grade" requirement.

### 3. Benchmarking dimension set (for Phase 6, `quant-analyst`)

**Validated and revised from the shortlist's flat starting list** (revenue growth, gross margin, opex ratios, R&D intensity). That list is directionally right but has two real problems checked against actual MBB/PE benchmarking practice and the MECE quality check:

1. **It reads as four parallel, independent items, but two of them aren't independent** — gross margin and opex ratios (SG&A%, R&D%) are successive steps of the *same* income-statement waterfall (Revenue → COGS → Gross Profit → Opex → Operating Profit). Presenting them as four unrelated categories obscures the real analytical value, which is seeing the *outcome* (margin) next to its *drivers* (cost ratios) so a reader can see, e.g., "Company X's thinner operating margin is driven by 2x-peer R&D intensity" — not a MECE violation once the categories are correctly understood as outcome-vs-driver within one statement, but worth stating explicitly rather than leaving it implicit.
2. **It has a real coverage gap**: all four items are 100% income-statement-derived. A genuine competitive-benchmarking table needs a balance-sheet dimension too — a company with strong margins but poor capital efficiency or high leverage is a materially different competitive story, and nothing in the shortlist's list would surface that.

**Revised structure — four categories, cut by financial-statement source (a defensible, non-arbitrary MECE seam) rather than by ratio type:**

| Category | Dimensions | Source statement | Role |
|---|---|---|---|
| **A. Growth & Scale** | Revenue growth (YoY; 3-yr CAGR where history allows); absolute revenue (context, not a peer-compared ratio) | Income statement, multi-period | Top-line momentum |
| **B. Profitability / Margin Waterfall** | Gross margin; Operating margin; Net margin (included with an explicit lower-comparability caveat — distorted by tax jurisdiction and one-offs) | Income statement, single-period | The *outcome* |
| **C. Cost & Investment Intensity** | SG&A % of revenue; R&D % of revenue (R&D intensity) | Income statement, single-period | The *drivers* behind B |
| **D. Capital Efficiency & Balance-Sheet Health** | Asset turnover (Revenue / Total Assets); Leverage (Total Debt / Equity, or Debt/EBITDA if reliably derivable from tagged XBRL concepts) | Balance sheet + cross-statement | The dimension the flat starting list omitted entirely |

**Explicitly scoped out, and why** (so this reads as a considered exclusion, not an oversight):
- **Valuation multiples** (P/E, EV/EBITDA, EV/Revenue) — real MBB/PE comp tables include these, but they require market price/shares data this project's named sources (SEC EDGAR + BLS/Census) don't ingest. Named here as a real, honest scope gap, not silently dropped.
- **Headcount-per-revenue-dollar** — reserved deliberately for the roadmap's own deferred `cost-structure-bench` v2, which differentiates specifically on this metric; including it here would blur that project's differentiation.

**Peer-set definition (issue-tree node B1), made concrete:**
- Inclusion: EDGAR primary-SIC match to the queried code (or crosswalked NAICS equivalent).
- Exclusions, stated and surfaced in the deliverable, not silently applied: non-operating shells/SPACs with immaterial revenue; filers where the matched industry is a minor segment (<materiality threshold, e.g., <10% of total revenue) where segment data allows that determination — otherwise flagged as "primary-SIC match, segment mix unknown," not silently included as if fully comparable; filers with stale filings (no 10-K in >18 months); micro-cap filers below a stated revenue floor (e.g., <$1M) that would otherwise skew quartile statistics.
- Statistics: **peer median and P25/P75 quartile range**, not mean — median resists outlier skew, standard real-world benchmarking practice, and matches the roadmap's own "peer median/quartile" language.
- Low-`n` handling: when the matched comp set is small (fewer than ~5 filers), quartile statistics are genuinely noisy — the deliverable must flag this explicitly (e.g., "peer statistics are directional given n=3") rather than presenting a thin sample with the same confidence as a deep one.

### 4. Deliverable structure (for Phase 9, `strategy-consultant`, authored once Phase 6/8 output is real)

**Important structural note carried forward from this framing**: because the tool answers an arbitrary industry code chosen at query time, Phase 9 is not authoring one static report — it is authoring a **narrative template** (governing-thought pattern, section structure, action-title patterns) that gets populated per query against Phase 6's real computed output. What follows specs that template's shape; Phase 9 fills it with real numbers once they exist, and works with `business-intelligence` on how it renders inside Phase 8's dashboard.

**SCR framing (SQR variant, since this is a question-answering tool, not a problem-diagnosis engagement):**
- **Situation** (agreed facts): "[Industry Name] (SIC [code] / NAICS [code]) comprises [n] SEC-registered public filers with disclosed FY[year] financials, benchmarked against [Census/BLS series] industry-receipts data."
- **Question**: "How large is this market, and which of the [n] public players are structurally positioned ahead of peers?"
- **Resolution / Governing Thought**: one synthesizing sentence tying market size *and* competitive dynamic together — not two facts glued with "and." Pattern: "[Industry] is a $[X]–$[Y]B public-filer revenue base ([Z]% of the $[W]B total industry per Census), where [the real competitive-dynamic finding — e.g., growth/margin concentration among a top tier, or a wide dispersion signaling fragmentation]."
  *(All bracketed figures above are illustrative placeholders showing the template's shape — not real data; no analysis exists yet to populate them.)*

**One-pager body — three action-titled sections, mirroring the issue tree's A/B/C directly:**

1. **Market Size** — action-title pattern: *"[Industry] is a $[X]–$[Y]B public-filer revenue base, equal to [Z]% of BLS/Census's $[W]B total-industry estimate"* — the coverage-ratio caveat is baked into the headline itself, not deferred to a footnote. Evidence: TAM range, `n`, % segment- vs. total-company-sourced, growth rate, fiscal-year vintage.
2. **Competitive Position** — action-title pattern: *"[n] of [total] comps cluster within a [x]pp margin band, but [Company A] and [Company B] are structural outliers on [dimension]"* — states the actual pattern found, not "Benchmarking Results." Evidence: the four-category benchmarking table (Section 3) with peer median/quartile, named outliers.
3. **Methodology & Confidence** — action-title pattern: *"This estimate is directional, not audit-grade: [x]% of matched filers relied on total-company revenue rather than segment-level data, and the comp set excludes all private participants by construction"* — states the actual limiting fact inline, visible in the main body, not buried in an appendix cross-reference.

**MECE-organized appendix, mirroring the body 1:1 plus one cross-cutting sourcing section:**
- **Appendix A — Market-Sizing Methodology Detail**: full Lens 1/Lens 2 build, SIC↔NAICS crosswalk applied, filer list with fiscal-year vintage, coverage-ratio calculation shown.
- **Appendix B — Comp-Set Definition & Exclusions**: inclusion/exclusion rule log, company-by-company rationale (matches the M&A/DD skill's own comp-set quality check: "membership justified company-by-company, not just SIC code").
- **Appendix C — Full Benchmarking Table**: all four categories × all included comps, peer median/quartile, sourced and dated.
- **Appendix D — Methodology & Limitations (full)**: the expanded version of body Section 3 — XBRL tag-normalization approach and known gaps, no-valuation-multiples scope statement, fiscal-year misalignment risk, private-market blind spot, low-`n` peer-statistics caveats, the full "directional, not audit-grade" statement.
- **Appendix E — Sources & Data Vintage**: SEC EDGAR accession numbers/filing dates referenced, BLS/Census series ID and vintage, crosswalk source citation.

### 5. Honest limits carried into the framing (not bolted on afterward)

Named explicitly so Phases 3–9 build with these as first-class constraints, not surprises discovered late:
- XBRL tag-normalization inconsistency across companies/years (roadmap's own named highest-risk item) — directly affects Category B/C ratio comparability; the fallback hierarchy in Section 2 is the concrete mitigation.
- Public-comp aggregation as a TAM proxy structurally undercounts true total-industry size (excludes private companies by construction) — the coverage-ratio framing in Section 2 makes this a stated, interpreted fact rather than a silent understatement.
- No valuation-multiple dimension — no market-price data source is named in this project's scope.
- SIC↔NAICS crosswalk imprecision — the two taxonomies don't map 1:1; some codes split or merge across the concordance, a real bounded source of matching error.
- Fiscal-year misalignment across comps with different fiscal year-ends — disclosed inline per Section 2/3, not smoothed over.
- Comp-set survivorship bias — only currently-SEC-registered filers are visible; recently delisted/acquired players silently drop from the universe.
- Low-`n` peer-quartile noise for narrow industry codes — flagged explicitly per Section 3, not presented with false confidence.

## Consequences

Phases 3–6 now have a concrete, non-arbitrary spec to build against: `developer` knows which XBRL fields the collector/dbt marts must actually normalize (revenue, segment revenue, gross profit, opex/SG&A, R&D, total assets, total debt/equity — not "every possible XBRL concept," directly bounding the roadmap's own tag-normalization risk); `quant-analyst` has the two-lens TAM methodology and the four-category benchmarking spec, including the peer-set inclusion/exclusion logic, ready to implement rather than invent at Phase 6. Phase 9's deliverable template is defined in shape now, while the framing is fresh, so authoring it later is populating a spec, not designing one from scratch under real-data time pressure.

One real, binding scope decision this creates: **TAM only, no SAM/SOM** — if a future stakeholder wants a client-specific SAM/SOM narrowing, that is an explicit v2 extension (user-supplied target segment/geography), not silently retrofitted into v1's generic industry-level output. Also binding: valuation multiples are out of scope for the benchmarking table for the stated data-source reason, not an oversight to be "discovered" later by `qa-tester` or a stakeholder.

This decision does not touch infrastructure, credentials, or code — no collectors, models, or dashboards were built in this phase, consistent with this agent's mandate to structure and frame, not build.

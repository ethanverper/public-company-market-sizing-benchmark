# 0010. Phase 10 Learning & Glossary: content decomposition plan and real-number grounding

Date: 2026-08-15
Status: accepted

## Context

Per `docs/roadmap.md`'s Phase 10 (`educator`), this phase adds a Learning
section and a Glossary to the dashboard — dual-register (plain language +
technical) explanations of TAM/SAM market sizing (decisions 0002/0006),
XBRL/tag normalization (decisions 0003/0005), the benchmarking ratio set
(decisions 0002/0005/0006), and MECE/Pyramid Principle structuring itself
(decision 0002, applied for real in decision 0009's authored deliverable).
Phase 8 (decision 0008) deliberately left this route unbuilt, per rule 15's
ownership discipline: content ownership determines decomposition ownership,
and this content is `educator`'s, not `business-intelligence`'s.

Per project-standards rule 15, this document is the decomposition plan
written *before* `Learning.tsx`/`Glossary.tsx` existed — the same discipline
`cross-cloud-spend-trace`'s decision 0007 and `factor-attribution-lens`'s
decisions 0010/0021 already established for their own Learning/Glossary
phases. Existing primitives are reused throughout (`Lead`, `Bullets`,
`Callout`, `Example`, `FootnoteMarker`, `RangeBracket`, `ConfidenceChip`,
`PeerDistributionStrip`, plus the shadcn `Tabs` component Phase 8 already
built) — no new primitive-tier component is introduced. One new shadcn-style
component, `Accordion` (`frontend/src/components/ui/accordion.tsx`), was
added by hand (following this project's existing `tabs.tsx` pattern, which
already imports from the unified `radix-ui` package) rather than via the
`shadcn` CLI, to avoid re-triggering decision 0008's own disclosed CLI
alias bug (`@/...` resolving to a literal `@/` directory) on a component this
phase did not need to re-verify that gotcha against.

Four new, content-specific interactive components were added in
`frontend/src/components/learning/`, scoped the same way
`frontend/src/components/charts/` is scoped to Results' own charts:
`CoverageRatioExplorer` and `QuartilePositionExplorer` (both predict-then-
reveal sliders against real SIC 7372 cut points), `TagResolutionCompare` (a
`Tabs`-based naive-lookup-vs-real-resolver comparison against Apple's real
disclosed tag lineage), and `IssueTreeDiagram` (a real, componentized visual
tree for decision 0002's actual MECE issue tree — CSS-bordered boxes,
matching this project's existing non-SVG primitive style, e.g.
`PeerDistributionStrip`, rather than a separate diagramming dependency).

## Real numbers, re-verified against prior decisions and live dbt models

Every number used below traces to a figure already hand-verified in
decisions 0002, 0003, 0005, 0006, or 0009, or to the exact SQL case
statements in `transform/models/marts/mart_market_sizing.sql`,
`mart_comp_peer_benchmark.sql`, and `mart_tam_estimate.sql` (read directly,
not transcribed from prose without checking) — nothing here is a fresh
Snowflake query, since this phase adds no new backend routes:

- **SIC 7372 FY2025 TAM**: Lens 1 `$2,146,684,000` (3 filers), Lens 2
  `$276,234,048,000` (Census, NAICS 511210, 2017 vintage), Public Market
  Coverage ratio `2146684000 / 276234048000 = 0.777090...%`,
  `coverage_interpretation = private_company_dominated`,
  `sample_coverage_ratio = 0.03` (3 of 100 known SIC 7372 CIKs),
  `confidence_tier = low` (decision 0006).
- **The coverage-band thresholds**, read directly from
  `mart_market_sizing.sql`'s `case` statement (not decision 0002's prose
  paraphrase, to get the exact operators right): `> 0.70` →
  `public_company_dominated`; `>= 0.30` → `meaningful_private_share`; else
  `private_company_dominated`. Investigate flags: `> 1.00` →
  `investigate_crosswalk_or_segment_mismatch`; `< 0.10` AND
  `filer_count >= 5` → `investigate_comp_set_too_narrow`.
- **Gross-margin peer quartiles, SIC 7372 FY2025, n=2**: p25 = 0.376504,
  median = 0.414306, p75 = 0.452107; ACI Worldwide 0.489908 (48.99%) →
  `top_quartile`; 3D Systems 0.338703 (33.87%) → `bottom_quartile` (decision
  0006's own hand-verification, matched to 6 decimal places).
- **The quartile boundary convention**, read directly from
  `mart_comp_peer_benchmark.sql`: `value >= p75` → `top_quartile`;
  `>= median` → `above_median`; `>= p25` → `below_median`; else
  `bottom_quartile` (ties go to the *higher* band).
- **Apple's real 3-tag XBRL revenue lineage** (decision 0003):
  `SalesRevenueNet` (through FY2015) → `Revenues` (FY2016) →
  `RevenueFromContractWithCustomerExcludingAssessedTax` (FY2017+), spanning
  19 real fiscal years (FY2007-FY2025) the live test suite
  (`test_tag_normalization_resolves_real_apple_revenue_history`) confirms
  all resolve.
- **The 2U, LLC bug** (decision 0005 §4, bug 1): CIK 1459417, FY2017
  `NetIncomeLoss` reported with `period_start=2017-01-02` in one filing
  (accession `0001047469-18-001109`) vs. `2017-01-01` in a later filing's
  comparative column (accession `0001459417-20-000003`), same value
  (-$29,423,000) — fixed by deduping `stg_edgar__xbrl_facts` on
  `(cik, canonical_concept, period_end)`.
- **The 1606 Corp bug** (decision 0005 §4, bug 2): CIK 1877461, FY2022-2024
  revenue $1,603 / $7,195 / $13,944, operating margin as low as -101,059% —
  fixed by scoping the `accepted_range` dbt test to
  `meets_peer_set_criteria = true` rows only, not by hiding or filtering the
  shell filer's real data.
- **Phase 9's real governing thought** (decision 0009 /
  `app/content/interpretation.py`'s `DELIVERABLES["7372:2025"]`), quoted
  verbatim in the MECE worked example, annotated against which of decision
  0002's three issue-tree branches (A/B/C) each clause answers.
- **The nine peer-compared metrics and four benchmarking categories**, read
  directly from `mart_comp_financials.sql` and
  `mart_peer_benchmark_stats.sql` (decision 0002 §3, decision 0006 §2):
  `revenue_growth_yoy`, `revenue_cagr_3yr` (Growth & Scale);
  `gross_margin`, `operating_margin`, `net_margin` (Profitability
  Waterfall); `sga_pct_revenue`, `rnd_pct_revenue` (Cost & Investment
  Intensity); `asset_turnover`, `leverage_debt_to_equity` (Capital
  Efficiency & Balance-Sheet Health).

## Decomposition plan

### Learning page (`/learning`, nav "Learning")

**Top of page, before the accordion** — sets the sense of progress: a
`Lead` stating the real four-method scope, plus a `Bullets` list of exactly
four items (one per upcoming card, each naming its own real headline
number) functioning as a syllabus/progress marker before disclosure.

**Progressive disclosure**: a shadcn `Accordion` (`type="single"
collapsible`, `defaultValue="market-sizing"`), one `AccordionItem` per
method. Each trigger shows the method name plus a live real-number preview
(`[ $2.1B — $276.2B ]`, `3 tags, 1 company, 19 years`, `n=2 peer group`,
`3 branches, 1 deliverable`) so scanning the collapsed list already previews
the payoff.

1. **Market Sizing — the two-lens TAM build**: `Lead` (TAM is two numbers,
   not one) → `Bullets` (Lens 1, Lens 2, the coverage ratio, the
   `least()`/`greatest()` range rule) → `Callout` (the "not meant to
   converge" framing) → `Example` reusing the real production `RangeBracket`
   + `ConfidenceChip` components with SIC 7372's real numbers → **interactive
   check**: `CoverageRatioExplorer` (two sliders — a hypothetical coverage
   ratio and a hypothetical filer count — live-classified by the real
   `classifyCoverageRatio()` port of `mart_market_sizing.sql`'s own case
   statement; a reveal button snaps both sliders to SIC 7372's real state and
   explains why the `investigate_comp_set_too_narrow` flag does *not* fire
   there despite the ratio being under 10%, since real `filer_count=3 < 5`)
   → `FootnoteMarker` to decisions 0002/0006.
2. **XBRL Tag Normalization — the fallback resolver**: `Lead` (Apple's own
   3-tag history) → `Bullets` (the real problem, the per-period fix, the
   full-audit-trail landing philosophy, the entity-total-only honest
   boundary) → `Callout` (alarm variant — the naive-lookup failure mode
   stated plainly) → **interactive check**: `TagResolutionCompare` (a
   `Tabs` toggle between a naive single-tag lookup, which resolves 9 of 19
   real fiscal years then goes silent, and the real resolver, which resolves
   all 19) → `Example` (both real bugs — 2U LLC's one-day period-identity
   mismatch, 1606 Corp's shell-filer denominator) → `FootnoteMarker` to
   decisions 0003/0005.
3. **The Benchmarking Ratio Set — nine ratios, judgment-free quartiles**:
   `Lead` → `Bullets` (the four categories cut by statement source, the nine
   named metrics, peer-set eligibility as a disclosed flag, the
   `percentile_cont` placement rule) → `Callout` (why `gross_profit` is
   sometimes "derived" — ACI Worldwide's real missing `GrossProfit` tag) →
   `Example` (the real n=2 gross-margin quartile numbers) → **interactive
   check**: `QuartilePositionExplorer` (a slider over a hypothetical gross
   margin, live-placed against SIC 7372's real p25/median/p75 by the real
   `classifyQuartilePosition()` port of `mart_comp_peer_benchmark.sql`'s own
   case statement, rendered through the actual production
   `PeerDistributionStrip` component; two reveal buttons snap to ACI
   Worldwide's and 3D Systems' real values) → `FootnoteMarker` to decisions
   0002/0005/0006.
4. **MECE & the Pyramid Principle — the tree that shaped this product**:
   `Lead` → `Bullets` (MECE defined, this project's real 3-branch split, the
   Pyramid Principle's answer-first inversion, SCR as its sentence-level
   form) → `IssueTreeDiagram` (a real, componentized tree rendering decision
   0002's actual A/B/C branches and their real leaf questions, with the
   MECE check restated at the bottom) → `Callout` (an action title states
   the actual pattern found, contrasted with a generic label) → `Example`
   (Phase 9's real governing thought, quoted verbatim, with inline
   `[A]`/`[B]`/`[C]` superscript annotations tying each clause back to the
   issue tree above it — the concrete demonstration that MECE decomposition
   and Pyramid Principle synthesis are one real, traceable pipeline on this
   project, not two separate abstract frameworks) → link to
   `/results?sic=7372` plus a `FootnoteMarker` to decisions 0002/0009 and the
   standalone deliverable.

Bottom of page: a `Card` pointing to `/glossary`, the same closing pattern
`cross-cloud-spend-trace`'s Learning page already established.

### Glossary page (`/glossary`, nav "Glossary")

A `Lead` (scope statement plus a `FootnoteMarker` pointing at both the
portfolio-wide and this project's own scoped `docs/glossary.md`), then two
`Card`-wrapped `Accordion` groups (progressive disclosure, consistent with
Learning):

- **Market-Sizing & Benchmarking Methods** (11 terms): TAM, the two-lens
  methodology, the Public Market Coverage ratio, confidence tier, sample
  coverage ratio (kept explicitly distinct from the coverage ratio, per
  decision 0009 §3's own real risk-catch), peer quartile placement, peer-set
  eligibility, MECE, issue tree, Pyramid Principle, SCR, action title.
- **XBRL & SEC Data Concepts** (5 terms): XBRL, canonical concept /
  tag-fallback resolver, `IS_RESOLVED_PRIMARY`, SIC↔NAICS crosswalk, 10-K /
  EDGAR company-facts API.

Each entry decomposed as: a plain-language line, an `Example`-styled
"Technical" block (reusing `Example`'s bordered/recessed treatment for the
more rigorous register rather than inventing a new visual form — the same
reuse decision this project applies everywhere else), and a short "where it
shows up here" pointer with a real in-app link.

## Nav / routing changes

`Learning` and `Glossary` appended to `Header.tsx`'s `NAV` array, after
"Real World Applications" — the pedagogical companion to the raw formula
reference on References & Formulas, with Glossary rounding out the content
stack. Both routes registered in `App.tsx`.

## Consequences

- `frontend/src/lib/coverage-bands.ts` and `frontend/src/lib/quartile-math.ts`
  extract the two real dbt case statements (`mart_market_sizing.sql`'s
  coverage/investigate-flag logic, `mart_comp_peer_benchmark.sql`'s quartile
  placement logic) into small, independently tested pure functions
  (`classifyCoverageRatio`, `classifyQuartilePosition`), covered by
  `coverage-bands.test.ts`/`quartile-math.test.ts` against the real SIC 7372
  numbers above and the exact boundary operators read from the SQL — the
  same "real numbers, not fixtures" testing convention
  `distribution-math.test.ts`/`format.test.ts` already established. The two
  interactive explorers import these functions rather than reimplementing
  the logic inline, so the interactive widgets and the real dbt models
  cannot silently drift apart.
- `frontend/src/components/ui/accordion.tsx` is a new shadcn-style primitive,
  added by hand rather than via the `shadcn` CLI (see Context).
- No new backend routes or Snowflake queries — every number in
  `Learning.tsx`/`Glossary.tsx` is a literal constant traceable to a prior
  phase's own hand-verified figure, per this document's "Real numbers"
  section, not a live fetch.
- No changes to Phases 1-9's pipeline, marts, API routes, or existing
  frontend sections — this phase only adds the two new routes Phase 8
  deliberately left unbuilt.

## Verification

- `npx tsc -b`: clean, no errors.
- `npx vitest run`: **19 of 19 passing** (Phase 8/9's original 10 +
  9 new — `coverage-bands.test.ts` (5 tests) and `quartile-math.test.ts`
  (4 tests), both asserting against the real numbers/operators listed above,
  including the exact `>0.70`/`>=0.30` and `>1.00`/`<0.10` boundary
  asymmetries copied from the live SQL, not approximated).
- `npx oxlint`: no new warnings (the four pre-existing warnings in
  `badge.tsx`/`tabs.tsx`/`use-fetch.ts`/`button.tsx` are unrelated to this
  phase).
- `npm run build`: succeeds; production bundle served via `uvicorn` +
  `StaticFiles` (the same single-service path decision 0008 established) —
  restarted after this phase's build and re-verified live.
- **Backend regression**: `uv run --all-packages --no-sync pytest
  app/tests/`, **10 of 10 passing**, live against the real `MARKET_SIZING_DB`
  Snowflake account — unaffected by this phase's frontend-only change, run
  anyway to confirm nothing broke.
- **Live browser verification** (Playwright, matching this project's own
  established standard): `/learning` and `/glossary` screenshotted at
  desktop (1440px) and mobile (375px), light mode (this project's default)
  and dark mode, zero console errors across every pass. All four Learning
  accordion cards opened and their real interactive elements exercised: the
  `CoverageRatioExplorer`'s two sliders dragged and its reveal button
  clicked (correctly landing `private_company_dominated`, `[ low
  confidence ]`-equivalent framing, and correctly *not* firing the
  too-narrow investigate flag at the real 3-filer count); the
  `TagResolutionCompare` tab switched from the naive lookup (9 of 19 years
  resolved) to the real resolver (19 of 19); the `QuartilePositionExplorer`
  slider dragged and both reveal buttons clicked (correctly landing
  `top_quartile`/`bottom_quartile` at ACI Worldwide's/3D Systems' real
  values); the `IssueTreeDiagram` and the annotated real governing-thought
  worked example both confirmed rendering. The Glossary's two accordion
  groups (16 total terms) opened and closed correctly, `type="single"
  collapsible` behavior confirmed (opening a second entry in the same group
  correctly closes the first, expected shadcn `Accordion` behavior, not a
  bug). No overlap/truncation at either viewport width.

**One real risk caught and fixed during this verification pass, not shipped
silently**: the first draft of `CoverageRatioExplorer` hardcoded a filer
count of 10 for its live classification regardless of slider state, which
meant clicking "reveal the real ratio" would show the
`investigate_comp_set_too_narrow` flag firing — factually wrong, since SIC
7372's real `filer_count=3` is below the flag's own `>= 5` guard and the
flag correctly does *not* fire in the live dashboard. Fixed by adding a
second, real filer-count slider (defaulting to the real value, 3) so the
explorer's reveal state exactly matches production truth, and by adding a
regression test (`coverage-bands.test.ts`'s "matches the exact >0.70/>=0.30
boundary asymmetry" and filer-count-guard cases) that would have caught this
class of error directly.

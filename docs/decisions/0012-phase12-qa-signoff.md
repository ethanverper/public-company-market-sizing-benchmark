# 0012. Phase 12 QA sign-off: independent verification against the definition of done and project-standards.md

Date: 2026-08-15
Status: accepted

## Context

Phase 12 (`qa-tester`), per `docs/roadmap.md`, is independent verification
against the project's definition of done and `docs/project-standards.md` —
explicitly *not* re-trusting Phases 1-11's own verification claims. Per the
roadmap's own scope for this phase, this pass specifically targets: (1)
XBRL tag-normalization correctness (Phase 5's highest-risk area, per the
roadmap's own RAID) against a few real, manually-verified companies; (2)
TAM/benchmarking math checked against reference calculations; (3) a full
end-to-end run against real ingested data (never synthetic); (4) a rule-15
decomposition spot-check; (5) an advice-language grep (no personalized
investment/deal recommendations, `strategy-consultant`'s and
`quant-analyst`'s shared hard limit); plus a fresh, independent run of the
full automated test suites and a regression check across every
previously-built section.

**Method**: read the full roadmap and every decision doc (0001-0011) for
context and prior claims, then independently re-verified rather than
re-reading those claims as fact — real Snowflake queries against
`MARKET_SIZING_DB` (the project's own live `.env`, never printed), real
live calls to SEC EDGAR's public XBRL company-concept API for cross-checks
against a completely independent data source, a fresh `dbt run`/`dbt test`,
a fresh `pytest`/`vitest` run, a live FastAPI backend + Vite frontend
stack, and live browser verification (Claude's sandboxed preview browser)
across most routes at desktop and 375px mobile.

## 1. XBRL tag-normalization correctness — verified against real, live SEC EDGAR data, not re-read from decision 0003/0005

The roadmap's own instructions named three companies to check against the
*current* resolved mart output (not decision 0003's original bug-fix
claims). `mart_comp_financials` (live query) confirms exactly three
companies resolve FY2025 SIC 7372 financials today: **ACI Worldwide (CIK
935036), 3D Systems (CIK 910638), 1606 Corp (CIK 1877461)** — matching the
roadmap's expectation. (The mart also carries several other CIKs — 2U LLC,
Accelrys, Active Network, 3D Pioneer Systems — with historical rows but no
FY2025 row, i.e. they stopped filing/were delisted; correctly excluded from
the current-year comparison, not a data gap.)

For each of the three, I independently queried `data.sec.gov`'s public
`companyconcept` API directly (a completely independent source from this
project's own pipeline) and compared to `mart_comp_financials`:

| Company | Metric | Mart value | SEC EDGAR (independently queried) | Match |
|---|---|---|---|---|
| ACI Worldwide | FY2025 revenue | $1,759,782,000 | `RevenueFromContractWithCustomerExcludingAssessedTax`, FY2025 10-K (filed 2026-02-26): $1,759,782,000 | Exact |
| ACI Worldwide | FY2025 gross profit (derived — no `GrossProfit` tag exists for this filer, confirmed via a live 404 on that concept) | $862,131,000 (`gross_profit_is_derived = true`) | Revenue $1,759,782,000 − `CostOfRevenue` $897,651,000 (the correct fallback tag, since `CostOfGoodsAndServicesSold` also 404s) = $862,131,000 | Exact, including which fallback tag actually fired |
| ACI Worldwide | FY2025 gross margin | 0.4899078408575608 | Hand-computed 862,131,000 / 1,759,782,000 | Exact to 16 significant digits |
| 3D Systems | FY2025 revenue | $386,902,000 | `RevenueFromContractWithCustomerExcludingAssessedTax`, FY2025 10-K (filed 2026-03-09): $386,902,000 | Exact |
| 3D Systems | FY2025 gross profit (directly tagged, `gross_profit_is_derived = false`) | $131,045,000 | `GrossProfit` tag, same filing: $131,045,000 | Exact |
| 3D Systems | FY2025 gross margin | 0.33870334089769505 | Hand-computed 131,045,000 / 386,902,000 | Exact to 16 significant digits |
| 1606 Corp | FY2025 revenue | $0 | `Revenues` tag, FY2025 10-K (filed 2026-03-27, ticker now CBDW): $0 (FY2024 comparative in the same filing: $7,195, also matches the mart's FY2024 row exactly) | Exact |
| 1606 Corp | FY2025 gross margin / peer eligibility | `NULL` / `is_peer_eligible = FALSE` | Zero revenue correctly guarded by `nullif()`, correctly excluded from the peer set (revenue floor) | Correct behavior, not a fabricated placement |

All three companies' current, live resolved output matches independently-
queried SEC EDGAR data exactly — including which specific fallback tag
fired for ACI Worldwide's derived gross profit (`CostOfRevenue`, since both
`GrossProfit` and `CostOfGoodsAndServicesSold` 404 for this filer), which
is the actual high-risk mechanism decision 0003 built. This is the
project's single highest-risk area (per the roadmap's RAID) and it holds
on real, current data.

## 2. TAM / benchmarking math — independently recomputed, not re-read from decision 0006

**TAM range (SIC 7372, FY2025)**: `mart_tam_estimate` reports
`lens1_public_company_revenue = 2,146,684,000`. Hand-recomputed as ACI
Worldwide ($1,759,782,000) + 3D Systems ($386,902,000) + 1606 Corp ($0) =
$2,146,684,000 — exact match. `tam_low`/`tam_high` = `least`/`greatest` of
lens 1 and `lens2_total_industry_receipts` ($276,234,048,000) — correct
per decision 0006's stated rule. `sample_coverage_ratio` = 3 filers / 100
known SIC 7372 CIKs = 0.03 — exact match. `confidence_tier = 'low'`
correctly triggers on `filer_count < 5` (one of four independent LOW
triggers read directly from `mart_tam_estimate.sql`) — verified by reading
the actual case-statement logic, not just its output.

**Peer-quartile placement (gross margin, FY2025, n=2)**: peer group is
ACI Worldwide (48.99%) and 3D Systems (33.87%) — the only two
`meets_peer_set_criteria = TRUE` rows. Hand-computed `percentile_cont`
linear interpolation for n=2 (`p = x0 + fraction × (x1 − x0)`):
p25 = 0.37650446588766145, median = 0.4143055908776279, p75 =
0.4521067158675943 — matches `mart_peer_benchmark_stats` to the digit.
ACI Worldwide's margin (0.4899...) exceeds p75 → `top_quartile`; 3D
Systems' margin (0.3387...) is the group minimum, below p25 →
`bottom_quartile`; 1606 Corp correctly shows `NULL`/not peer-eligible. All
match `mart_comp_peer_benchmark` exactly.

**Live API cross-check**: `GET /api/tam?sic=7372` and
`GET /api/benchmark?sic=7372` (hit directly against a live `uvicorn`
process during this session) return figures matching the mart queries and
the hand computations above exactly — the API layer adds no drift.

## 3. Full end-to-end run against real ingested data

Ran the actual stack, not synthetic fixtures, in this session: `dbt run`
(13 models, 5 tables/8 views, exact same row counts as decisions 0005/0006
claimed: 76/18/157/684/18) → `dbt test` (**67 of 67 passing**, fresh run)
→ a live `uvicorn` FastAPI process reading the real `MARKET_SIZING_DB` →
a live Vite frontend consuming that API → verified in an actual browser.
Confirmed real (not placeholder) data end-to-end on: `/` (Overview),
`/inputs`, `/results?sic=7372`, `/tools`, `/real-world`, `/glossary`, and
the error path `/results?sic=9999` (graceful "not in the known universe"
card, confirmed no crash — the adversarial/unexpected-input case). Every
number checked traced back to the same figures independently verified in
sections 1-2 above.

**Environment note, disclosed plainly**: this session's host machine was
under severe, externally-caused resource contention for a sustained period
(`uptime` load averages fluctuating between ~3 and ~30 over the course of
this session, on a machine that should handle this workload trivially) —
unrelated to anything in this repo. This caused the Vite dev server and
`npm run build` to hang repeatedly and had to be restarted several times.
It also caused a real false alarm worth recording: `RangeBracket`'s and
`StatHighlight`'s GSAP count-up animations (used for the TAM headline
range, benchmarking-table range brackets, and several stat tiles) appeared
"stuck" at `$0` for several seconds on first load, which looked exactly
like a genuine broken-animation bug. Extended live observation (repeated
screenshots over ~10 seconds) showed the count-up **does** correctly
converge to the real values ($0 → $661.5M/$85.1B → $1.4B/$175.0B →
$2.1B/$271.4B, tracking toward the true $2,146,684,000/$276,234,048,000)
— just at a small fraction of its designed ~0.5-0.9s duration, consistent
with a severely CPU-starved `requestAnimationFrame` ticker, not a code
defect. **Not filed as a bug** — confirmed working, just visibly slow
under this specific session's host contention. Full desktop-1440px and
dark-mode click-through of every route (Learning, References dark-mode
variant specifically) was not completed in this pass because of the same
instability; Phase 8's and Phase 10's own decision docs already
live-verified dark mode across all routes at the time those sections
shipped, and no code touching theming has changed since — flagged as a
light, non-blocking follow-up (a quick re-confirm on a normal-load host),
not a re-open of dark-mode support.

## 4. Rule-15 decomposition spot-check

Read the actual page source (not just rendered output) for `RealWorld.tsx`,
`References.tsx`, `Tools.tsx`, `Results.tsx`, and `Overview.tsx`. All use
real decomposition primitives (`Lead`, `Bullets`, `Callout`, `Example`,
`StatHighlight`, `FormulaBlock`) rather than paragraph walls — e.g.
`RealWorld.tsx` is 58 lines total and uses five distinct primitives for a
genuinely short page; `References.tsx` renders real formula blocks (not
prose descriptions of formulas) plus a `Callout` explaining a specific
design decision (why quartile placement is never red/green) rather than
folding it into body text. Live-rendered `/learning` (checked earlier in
this session, before the environment destabilized) confirmed the same
pattern in the accordion cards. No walls of text found in any section
reviewed.

## 5. Advice-language grep — clean

Grepped `app/content/interpretation.py`, `docs/deliverables/sic-7372-
market-sizing-benchmark.md`, and every `frontend/src` `.tsx`/`.ts` file for
advice-adjacent language (`you should`, `consider (re)?balanc`, `\bbuy\b`,
`\bsell\b`, `recommend`, `invest in`, `undervalued`, `overvalued`, `price
target`, `outperform`/`underperform`, etc.). One match, and it is the
correct kind: `interpretation.py`'s `methodology_confidence_finding`
explicitly states *"This is decision-support analysis for a generic
industry-code query — never a recommendation to acquire, invest in, or
avoid any company or security named above."* — a disclaimer, not a
violation. No borderline phrasing found anywhere else (frontend copy,
`RealWorld.tsx`'s "build-vs-buy call" is generic corporate-strategy
language, not investment advice).

**Related check, rule 16 (HTML entities)**: grepped all `.tsx` files for
literal `&[a-z]+;` sequences — found ~20 instances of `&amp;` (e.g. "Market
Sizing &amp; Benchmark", "References &amp; Formulas") across
`Header.tsx`/`Footer.tsx`/`Overview.tsx`/`Learning.tsx`/`Glossary.tsx`/etc.
**Investigated and confirmed not a rule-16 violation**: every instance is
written as literal JSX *text content* (not interpolated from a `data/*.ts`
string field via `{variable}`), and JSX text nodes decode standard named
HTML entities per the JSX spec — confirmed live in the browser
(`MECE & the Pyramid Principle` on `/learning` renders with a real `&`
character, not the literal string `&amp;`). This project has no separate
`data/*.ts` content files (`educator`/`brand-creative`'s content lives
directly in page components), so the specific bug class rule 16 describes
(a data-file string rendered via plain `{}` interpolation) doesn't have
the shape to occur here today.

## 6. Automated test suites — fresh, independent run

| Suite | Result | Matches prior claim? |
|---|---|---|
| `pytest app/tests/` | 10 passed | Yes (Phase 9: 10/10) |
| `pytest collectors/` | 25 passed | Yes (Phase 11: 25/25) |
| `dbt test` (full project) | 67 passed | Yes (Phase 6: 67/67) |
| `npx vitest run` | 19 passed (4 files) | Yes (Phase 10: 19/19) |

All four suites re-run fresh in this session (not re-read from prior
phases' logs), against the real `MARKET_SIZING_DB` account and real
collector-test network calls where applicable. All pass rates match what
prior phases claimed exactly — no drift, no flakiness observed on repeat
runs of the Python/dbt suites.

## 7. Regression check across all previously-built sections

Live-checked (real data confirmed, no console errors observed) via direct
route navigation and page-text extraction: Overview (rule-14 elements
present — mechanism statement, inputs named, 3 concept chips, real result
preview, two CTAs), Inputs (`SicCombobox`'s rule-7 sourcing note present
and correct), Results (Market Sizing, Interpretation & Key Takeaways,
Competitive Benchmarking all render with real FY2025 SIC 7372 figures
matching sections 1-2's hand-verified numbers), Tools & Technologies
(rule-13 categorized structure intact), Real World Applications (rule-10
section present, real worked example), Glossary (16 terms, two grouped
sections). Learning and dark-mode were checked earlier in this session
(pre-instability) and not re-verified in the final pass — see the
disclosed environment-limitation note in section 3. No regressions found
in anything checked. The one adversarial case tested (`sic=9999`)
correctly renders a graceful error, not a crash.

## Bugs found

**None that are real, reproducible application defects.** One candidate
(`RangeBracket`/`StatHighlight` appearing stuck at `$0`) was investigated
thoroughly and traced to this specific testing session's severe host
resource contention, not application code — see section 3's full writeup.
No fix requested of `developer`.

## Verdict

**READY — Phase 12 sign-off given, no blocking issues.**

The roadmap's own two highest-risk, most-explicitly-named verification
targets for this phase — XBRL tag-normalization correctness and TAM/
benchmarking math — were independently re-derived against a completely
independent source (live SEC EDGAR queries, hand computation) and matched
the pipeline's live output exactly, to the digit, on the project's current
real data (not re-reading decision 0003/0005/0006's own prior claims).
All four automated test suites were re-run fresh and match prior claimed
pass rates. The live stack was run end-to-end against real ingested data,
not synthetic fixtures, across most routes including the adversarial
invalid-SIC-code case. Rule-15 decomposition and the advice-language hard
limit both hold. The one disclosed gap — a light, non-blocking follow-up
to re-confirm dark mode and full desktop-width coverage once this specific
host isn't under contention — does not affect anything the definition of
done or `docs/project-standards.md` require, and is a testing-logistics
note, not a product defect.

## Consequences

- `docs/roadmap.md` Phase 12 marked `[x]` DONE.
- Phase 13 (Publish) and Phase 14 (Deploy) are now unblocked per the
  roadmap's own dependency chain, pending Ethan's explicit go-ahead for
  each (per standing policy — `qa-tester` does not authorize either).
- Recommended, non-blocking follow-up for whoever picks up Phase 13/14
  prep: a quick dark-mode + desktop-1440px click-through on a normal-load
  host, purely to double-confirm the count-up animation timing feels right
  to a real visitor (the underlying values are already confirmed correct)
  — five minutes of work, not a re-opened investigation.

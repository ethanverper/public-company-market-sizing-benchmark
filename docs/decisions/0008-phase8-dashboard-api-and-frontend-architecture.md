# 0008. Phase 8 dashboard: API architecture, frontend build, real bugs found, and honest verification

Date: 2026-08-15
Status: accepted

## Context

Phases 5-6 (decisions 0005/0006) left real, live-verified dbt marts in
`MARKET_SIZING_DB.MARTS` (`mart_tam_estimate`, `mart_comp_peer_benchmark`,
`mart_comp_financials`, `mart_peer_benchmark_stats`) and Phase 7 (decision
0007) set the visual identity direction. This phase (`business-intelligence`)
builds the actual benchmarking dashboard and the project's full
`docs/project-standards.md` section set against both: a pure-JSON FastAPI
backend (`app/`) reading the marts, and a React/Vite/TypeScript/Tailwind/
shadcn frontend (`frontend/`) implementing decision 0007's spec.

## Decision 1 — API layer: plain SELECTs against Phases 5-6's already-materialized marts, no dbt run per request

A new uv workspace member: the repo root `pyproject.toml` itself is now also
a real package (`packages = ["app"]`, mirroring
`cross-cloud-spend-trace/pyproject.toml`'s own root-as-package pattern
exactly, rather than a nested `app/pyproject.toml`), with `app/main.py`
(FastAPI app + production static-asset serving) and `app/api/routes.py` (the
JSON contract), `app/data/snowflake_client.py` + `app/data/queries.py` (the
read layer).

**Why plain SELECTs, not re-running dbt**: `transform/`'s dbt project
(decisions 0005/0006) is real and correct, but invoking `dbt run`/`dbt test`
per HTTP request would be slow, heavy, and would recompute marts that don't
actually change between requests — they only change when the Airflow-
orchestrated pipeline (Phase 4) re-runs. This is the same "don't recompute
what's already been computed" discipline `cross-cloud-spend-trace`'s decision
0006 established, adapted to this project's real architecture: that
project's already-computed output is cached Parquet read via pandas; this
project's is materialized Snowflake tables read via parameterized `SELECT`s
(`app/data/queries.py`) over a single reused `snowflake.connector` connection
(`app/data/snowflake_client.py`, guarded by a lock, auto-reconnects once on a
stale/dropped connection). Every number the API serves is the literal,
already-verified output of `dbt run` against real EDGAR/BLS/Census data — the
same real SIC 7372 figures decisions 0005/0006 hand-verified.

**Constrained-input enforcement, defense in depth (rule 2)**: `sic` query
params are validated server-side against `stg_edgar__sic_index`'s real,
live-discovered SIC universe (`app/api/routes.py`'s `_validate_sic`,
cached per-process via `lru_cache`) — an unrecognized code 404s with a
message pointing at `GET /api/sic-codes`, before it can reach a query.
Verified live: a direct `GET /results?sic=9999` in the running frontend
renders a graceful "SIC 9999 isn't in the known universe" card with a link
back to `/inputs`, not a crash (see Verification below).

**Honest current-state note**: because Phase 3's collector was only ever run
against `EDGAR_TARGET_SIC=7372` (decision 0003's `.env.example` default),
`stg_edgar__sic_index` currently contains exactly one real SIC code. The
`/api/sic-codes` endpoint and the frontend's `SicCombobox` are both built
generically (parameterized by whatever `stg_edgar__sic_index` actually
contains) — if Ethan re-runs the collector against a different
`EDGAR_TARGET_SIC`, more codes appear automatically on the next process
restart, no frontend/backend code change required. This is a real,
disclosed reflection of the pipeline's current scope, not a hardcoded
single-option dropdown dressed up as a combobox.

## Decision 2 — frontend stack, and a real shadcn CLI gotcha found live

React + Vite + TypeScript + Tailwind CSS v4 + shadcn/ui (`-b radix`, the
same `radix-nova` style `cross-cloud-spend-trace`'s decision 0006 already
found necessary for `asChild`/`Slot` composition), Recharts for the one real
chart (Public Market Coverage ratio trend), GSAP for the
`RangeBracket`/`ConfidenceChip`/`PeerDistributionStrip` motion decision 0007
§5 specified, `next-themes` for the light-default/dark-secondary toggle.

**A new, different shadcn CLI gotcha from the one `cross-cloud-spend-trace`
hit**: this project's `shadcn@4.18.0` `add` command, run against a
`components.json` with a `@/*` -> `./src/*` `tsconfig` path alias, wrote
every generated file into a literal directory named `@` at the frontend
root (`./@/components/ui/*.tsx`, `./@/lib/utils.ts`) instead of resolving
the alias into `./src/...` — a real, live-caught CLI bug (confirmed via
Vite's own `Failed to resolve import "@/lib/utils"` pre-transform errors,
not assumed). Fixed by moving the generated files into `src/components/ui/`
and `src/lib/utils.ts` and deleting the stray `@/` directory — no component
code was regenerated, only relocated. Flagged here the same way
`cross-cloud-spend-trace`'s decision 0006 flagged its own shadcn-style
gotcha: don't trust the CLI's own "created N files" success message without
verifying the files landed where the app actually imports from.

Fonts are self-hosted via `@fontsource/source-serif-4`,
`@fontsource-variable/public-sans`, and `@fontsource/ibm-plex-mono` (decision
0007 §4's exact type system) — no CDN `<link>`, same "no external
font-runtime-dependency" discipline `cross-cloud-spend-trace`'s decision 0006
established for Geist.

## Decision 3 — decision 0007's literal hex values needed re-stepping to pass the `dataviz` skill's accessibility validator, not a visual-direction change

Per this agent's mandate, `dataviz` was loaded before writing any chart/
color code, and its `scripts/validate_palette.js` was run against decision
0007 §3's literal hexes. Two real, computed failures, both fixed by
re-stepping *within the same hue and the same light-to-dark direction*
decision 0007 specified — not a different color story:

- **The single-hue-sequential quartile scale** (`--quartile-1..4`):
  decision 0007's literal `bottom_quartile: #DCE4EE` (light) and
  `#1B2532` (dark) both failed the ordinal-ramp validator's light-end
  contrast floor (`< 2:1` against the card surface — `1.28:1` light,
  `1.12:1` dark) — the lightest/darkest step sat too close to its own
  mode's surface to read as a visible step at all. Re-stepped to
  `#A3B9D5 / #7C9AC0 / #3D5F8A / #1E3A5F` (light) and
  `#3A4E6C / #4E6E9C / #6C93C4 / #7FA8D9` (dark) — same single navy hue
  (hue spread 1-5°), same monotone light-to-dark direction, both now
  `ALL CHECKS PASS` (`--ordinal`, light-end contrast 2.01:1 / 2.04:1).
- **`--caution` as body/label text** (`ConfidenceChip`'s `low confidence`
  label, `Callout`'s alarm variant): decision 0007's literal `#A9642A`
  cleared 4.35:1 against the light background — just under the WCAG
  4.5:1 normal-text floor. Nudged one step darker, same amber family, to
  `#8F5620` (5.61-5.97:1, verified via the validator's exported
  `contrast()` helper). `--assured` and both dark-mode values already
  cleared their floors unmodified.

Every other token in decision 0007 §3 (background/foreground/accent, the
dark-mode pairs, the coverage-band neutral-icon treatment) is implemented
exactly as specified, unmodified. This is a contrast-driven refinement
within the spec's own stated hue/direction, not an improvised different
visual direction — flagged explicitly per this agent's own standing
instruction to build to decision 0007 exactly.

## Decision 4 — rule 9a Interpretation & Key Takeaways: the Phase 9 handoff mechanism

Per `docs/roadmap.md`'s Phase 9 entry and decision 0007 §9's explicit
ownership note, this phase builds the section's shell only, not its
narrative content. Mechanism: `app/content/interpretation.py` defines a
typed `Deliverable` model (situation/question/governing_thought, three
action-titled findings, key takeaways) and an empty `DELIVERABLES: dict`
registry keyed by `f"{sic}:{fiscal_year}"`. `GET /api/interpretation` looks
up that dict; with no entry (the real, current state — Phase 9 hasn't run
yet) it returns a structured `{"status": "pending_phase_9", ...}` response,
never fabricated prose. The frontend's `InterpretationSection`
(`frontend/src/components/results/InterpretationSection.tsx`) renders that
pending state as an honestly-labeled empty state with the SCR shape
(Situation/Question/Governing Thought) shown structurally
(`aria-hidden`, dashed borders, no real text) so Phase 9 has an unmistakable
visual slot to fill — and once `strategy-consultant` adds a real entry to
`DELIVERABLES`, the same component renders the real deliverable with zero
frontend changes required. This is documented in three places so it can't
be missed the way `docs/project-standards.md`'s own change log documents an
earlier ownership gap: this decision doc, `app/content/interpretation.py`'s
module docstring, and `docs/roadmap.md`'s Phase 9 entry.

## Verification

**Backend** (`uv run --all-packages --no-sync pytest app/tests/`, 9/9
passing, live against the real `MARKET_SIZING_DB` Snowflake account, no
mocking): asserts the exact real SIC 7372 FY2025 figures decision 0006 hand-
verified (`lens1_public_company_revenue` = $2,146,684,000, `lens2` =
$276,234,048,000, `confidence_tier = low`, `primary_lens =
lens2_total_industry`), the real gross-margin quartile placements (ACI
Worldwide `top_quartile` at 48.99%, 3D Systems `bottom_quartile` at 33.87%,
peer p25/median/p75 matching decision 0006's hand-recomputed values to 6
decimal places), 1606 Corp's correctly-null non-peer-eligible row, the FY2012
`investigate_comp_set_too_narrow` flag firing live, and the honest
`pending_phase_9` interpretation contract.

**Frontend** (`npx vitest run`, 10/10 passing): `formatUsdCompact` against
the real Lens 1/Lens 2 dollar figures (including the exact small-value
truncation bug class `cross-cloud-spend-trace`'s decision 0006 documents,
tested here directly so it can't regress silently), the real hand-verified
gross-margin percentages, and `PeerDistributionStrip`'s position math
against the real 2-company peer group's own min/max.

**Live browser verification** (Playwright, matching this project's own
established "verify live, don't just confirm the build compiles" standard):
every route (`/`, `/inputs`, `/results`, `/tools`, `/references`,
`/real-world`) screenshotted at desktop (1440px) and mobile (375px), in both
light mode (this project's default) and dark mode, zero console
errors/warnings across all passes. Confirmed rendering real data, not
placeholders: the `[ $2.1B — $276.2B ]` range bracket, `low confidence` chip,
`3 of 100 known filers resolved`, ACI Worldwide/3D Systems/1606 Corp by real
entity name with real quartile placements, the real Public Market Coverage
ratio trend line (2008-2025). The `SicCombobox` search-and-select flow was
driven end-to-end (type "7372" -> select -> "Run this code" -> lands on
`/results?sic=7372`); an invalid direct URL (`/results?sic=9999`) was
confirmed to render the graceful error card, not a crash. The production
single-service path (`frontend/dist/` mounted via `StaticFiles`, matching
`cross-cloud-spend-trace`/`factor-attribution-lens`'s own established
pattern) was independently verified by restarting `uvicorn` after `npm run
build` and re-confirming `GET /`, `GET /results` (SPA fallback), and
`GET /api/tam?sic=7372` all serve correctly from one process.

## Honest, disclosed limitations

- **The SIC combobox currently has exactly one real option** (7372) — a
  direct, honest consequence of Phase 3's collector only ever having been
  run against that one target code (see Decision 1). The mechanism is real
  and generic; the current data behind it is narrow. Not something this
  phase can or should fix by inventing additional SIC codes.
- **Export is "copy shareable link" + browser print/PDF**, not a
  dedicated server-rendered PDF export. Since every result is addressable
  by URL (`/results?sic=X`) and the print stylesheet hides the nav/share
  chrome (`print:hidden`), this satisfies rule 8's export/share bar without
  a new PDF-generation dependency — flagged as the specific interpretation
  chosen, not a silent gap.
- **The bundle is a single ~863 kB JS chunk** (Vite's own build warning) —
  acceptable for this project's real traffic shape (a portfolio dashboard,
  not a high-traffic app) but a real candidate for route-level code-splitting
  if this becomes a genuine performance concern later; not addressed in this
  phase.
- **A single reused Snowflake connection, not a pool** — acceptable for this
  project's real concurrency needs (see Decision 1); would need revisiting
  before any high-concurrency production use.

## Consequences

- `app/` (FastAPI backend, 9 real tests) and `frontend/` (React dashboard, 10
  real tests, full section set) are both real, live-verified deliverables.
  Phase 9 (`strategy-consultant`) has a real, documented place
  (`app/content/interpretation.py`) to author the answer-first deliverable
  into, with the frontend already wired to render it once it lands.
- Decision 0007's color tokens are implemented with two disclosed,
  contrast-driven re-steppings (Decision 3) — everything else (typography,
  motion language, component mapping, section decomposition, the range-
  bracket signature device) is implemented exactly as specified.
- No changes to Phases 1-6's pipeline/marts — this phase only reads them.

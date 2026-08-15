# 0009. Phase 9 answer-first deliverable authoring

Date: 2026-08-15
Status: accepted

## Context

Per `docs/roadmap.md`'s Phase 9 and this agent's own earlier Phase 2 spec
(`docs/decisions/0002-phase2-mece-question-framing-and-deliverable-structure.md`),
this phase authors the actual MBB-style structured deliverable for SIC 7372
FY2025 against Phase 6/8's real, live-verified marts
(`docs/decisions/0006-phase6-benchmarking-statistics-and-tam-confidence-methodology.md`,
`docs/decisions/0008-phase8-dashboard-api-and-frontend-architecture.md`), and
populates `app/content/interpretation.py`'s `DELIVERABLES` registry so the
frontend's `InterpretationSection` renders real content in place of the
`pending_phase_9` empty state Phase 8 built as a shell.

**A real, disclosed constraint on how this phase was carried out**: this
session had no Bash/shell execution tool available (no way to run
`uv run`, `pytest`, a live browser session, or `git commit`/`push`) — a
genuine tooling gap for this specific invocation, not a judgment call. This
governed every downstream decision below.

## Decision

### 1. Authored entirely from already-documented, hand-verified real numbers — no new live query

Because no execution tool was available, every figure in the deliverable
traces to a number already hand-verified and disclosed in a prior phase's
decision doc or committed test file (`docs/decisions/0002-...md` through
`0008-...md`, `app/tests/test_api.py`, `frontend/src/lib/format.test.ts`) —
never a fresh Snowflake query run in this session, and never an invented
number to fill a template gap. This is a stricter version of this agent's
standing mandate ("every claim traces to real, already-computed output"),
not a relaxation of it: normally this agent would run a fresh query to
confirm current mart state before writing; here, the prior phases' own
hand-verification sections *are* that already-computed output, cited
directly rather than re-derived.

**Real consequence, stated honestly rather than papered over**: the full
nine-metric x company benchmarking table (Appendix C of the standalone
deliverable) is only reproduced in full for the one metric (`gross_margin`)
and one company (ACI Worldwide's full FY2025 ratio set) that a prior
phase's own hand-verification actually covered end to end. 3D Systems' and
1606 Corp's remaining FY2025 ratios (SG&A%, R&D%, asset turnover, leverage,
operating/net margin) are genuinely computed and correct in
`mart_comp_peer_benchmark` — the live dashboard and `GET /api/benchmark`
already serve them — but this authoring session did not independently
re-confirm each cell, so the deliverable states that gap explicitly rather
than backfilling with values copied without a hand-verification citation.
This is the "flag a genuine data gap, not invent precision" discipline this
agent's own mandate requires, applied to this session's own tooling
constraint rather than to the underlying pipeline's limitations (which were
already fully disclosed by Phase 6).

### 2. The governing thought: lead with the coverage-ratio caveat inside the headline itself, not softened into false confidence

Real tension worth naming: `confidence_tier = low` across every fiscal year
of this project's real SIC 7372 data (decision 0006's own honest finding),
and the peer comparison rests on `n=2`. A governing thought that ignored
this to sound more decisive would be exactly the "overselling precision"
Phase 6/RAID both warn against. The call made here: state the $276.2B
Census figure as the confident anchor (a real, government-measured total,
not itself low-confidence) and fold the *public-filer* coverage gap and the
*peer-comparison* thinness into the same sentence as qualifiers, not as a
separate hedge — "a private-company-dominated market by construction, not a
data gap" reframes what could read as a data shortfall as a genuine,
correctly-labeled structural fact about the industry. This keeps the
sentence answer-first and synthesizing (market size + competitive dynamic
tied together, per decision 0002 §4's own requirement) without
overselling what the 2-company peer comparison can actually support.

### 3. Two distinct small ratios, kept explicitly distinct

A real risk this authoring pass caught: `sample_coverage_ratio` (3%, filer-
universe completeness — 3 of 100 known CIKs resolved) and the Public Market
Coverage ratio (~0.78%, Lens 1 ÷ Lens 2, dollar-based industry-structure
measure) are both small numbers for SIC 7372 but measure genuinely
different things. Conflating them into one "3%" or one "0.8%" headline
would be a real accuracy error, not just an imprecision — the deliverable
and the registry entry both state both ratios explicitly, labeled by what
each one actually measures.

### 4. Interpretation registry content is a tighter excerpt of the standalone deliverable, not a duplicate

`app/content/interpretation.py`'s `DELIVERABLES["7372:2025"]` entry mirrors
the standalone deliverable's SCR + three action-titled sections + key
takeaways, but omits the five-section MECE appendix (Appendix A-E) — the
appendix's detail (company-by-company comp-set rationale, full crosswalk
mechanics, source citations) is real MBB-deliverable content but not what
rule 9a's in-app "Interpretation & Key Takeaways" section is for; a visitor
wanting that depth is pointed to the standalone document. This is this
agent's own call on the split the task explicitly left open ("your call on
how much of the full deliverable fits there vs. stays in the standalone
doc").

## Verification — honestly incomplete, stated plainly

**Not done in this session, for the stated tooling reason (no Bash/shell
tool available)**:
- `app/content/interpretation.py` was not run through `pytest` in this
  session to confirm it imports cleanly and `GET /api/interpretation`
  actually returns the new entry instead of `pending_phase_9`.
- The app was not loaded in a live browser to visually confirm the
  Interpretation section on `/results?sic=7372` renders this content.
- No `git commit`/`push` was performed — this phase's file changes exist on
  disk only, not in version control, as of this decision doc's writing.

**What was verified**: the new `Deliverable`/`ActionTitledFinding`
construction in `app/content/interpretation.py` was checked by direct
re-read against the exact Pydantic field shapes `app/content/interpretation.py`
(pre-existing, Phase 8's own schema) already defines — field names, types,
and nesting match exactly, so the registry entry should satisfy the schema
`app/api/routes.py`'s `interpretation()` endpoint already serializes via
`deliverable.model_dump()`. This is a static, read-based check, not a live
execution check, and is disclosed as such.

## Consequences

- `docs/deliverables/sic-7372-market-sizing-benchmark.md` is the complete,
  standalone MBB-style one-pager + five-section MECE appendix.
- `app/content/interpretation.py`'s `DELIVERABLES` dict now has a real
  `"7372:2025"` entry; `GET /api/interpretation?sic=7372` should return
  `{"status": "ready", ...}` instead of `pending_phase_9` — **unconfirmed
  by live execution in this session**, flagged explicitly per this decision
  doc's Verification section above.
- **Follow-up required before this phase can be marked fully complete**:
  someone with Bash/shell/browser tool access (`developer`, `qa-tester`, or
  Ethan directly) needs to (1) run `uv run --all-packages --no-sync pytest
  app/tests/ frontend`-equivalent checks, (2) load the app and visually
  confirm the Interpretation section renders real content, (3) `git add` /
  `git commit` / `git push` this phase's three new/changed files
  (`app/content/interpretation.py`, `docs/deliverables/sic-7372-market-sizing-benchmark.md`,
  this decision doc, and the roadmap update) to `main`, and (4) backfill
  Appendix C's remaining cells (3D Systems'/1606 Corp's full FY2025 ratio
  set beyond gross margin) with a live-query hand-verification, the one
  disclosed gap in the standalone deliverable's own Appendix C.
- No changes to Phases 1-8's pipeline, marts, API routes, or frontend
  components — this phase only added content into the exact slot Phase 8
  built for it.

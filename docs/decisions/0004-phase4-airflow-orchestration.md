# 0004. Phase 4 Airflow orchestration — schedules, retry policy, and how it was verified without Docker

Date: 2026-08-14
Status: accepted

## Context

Phase 3 built and live-verified two collectors (SEC EDGAR/XBRL,
BLS/Census) but only as manual `uv run` / `docker compose run --rm`
invocations. Phase 4's job, per `docs/roadmap.md`: put both on a real,
Airflow-scheduled cadence — the team's first genuine DAG-based orchestrator
(prior projects used Docker + manual/scheduled runs, not this). Three things
needed real decisions, not defaults: (1) what schedule actually fits each
source's real release cadence, (2) a retry policy that respects SEC EDGAR's
fair-access/rate-limit policy rather than fighting it, (3) how to verify any
of this without a reachable Docker daemon in this sandbox (same disclosed gap
as Phase 3).

## Decision 1 — DAG architecture: orchestration shells out to Phase 3's exact entrypoints, never reimplements them

`orchestration/dags/edgar_xbrl_collector_dag.py` and
`orchestration/dags/bls_census_collector_dag.py` each contain exactly one
`BashOperator` task running:

```
uv run --no-sync --package market-sizing-edgar-collector python -m edgar_collector
uv run --no-sync --package market-sizing-bls-census-collector python -m bls_census_collector
```

— the identical command `collectors/*/Dockerfile`'s `ENTRYPOINT` already
uses, invoking the same `run()` functions Phase 3 tested end-to-end. No
collection logic (HTTP calls, XBRL normalization, Snowflake writes) lives in
`orchestration/`. `bls_census_collector.main.run()` already pulls BLS QCEW
*and* Census Economic Census in one process (Phase 3's design), so the
`bls_census_collector` DAG has one task, not two, matching that existing
entrypoint rather than splitting it apart in orchestration code.

**Why `BashOperator` shelling into `uv run`, not a Python-native
`PythonOperator` importing the collector modules directly**: Airflow itself
runs in a separate, isolated venv (`orchestration/.venv-airflow`, installed
via `pip`/`uv pip install` against Airflow's own pinned constraints file) —
deliberately kept apart from the collectors' `uv` workspace so Airflow's own
large, fast-moving dependency set (FastAPI, SQLAlchemy, Pydantic, etc.) never
collides with `collectors/*`'s pinned versions (`snowflake-connector-python`,
`requests`). A `PythonOperator` would require installing the entire
collectors workspace *into* Airflow's venv, defeating that isolation.
Shelling out via `uv run` keeps the two environments fully separate while
still reusing the exact tested code path — the standard pattern for
orchestrating externally-packaged jobs, not a workaround.

**Credential handling**: Airflow Connections/Variables are deliberately *not*
used to store Snowflake credentials, `CENSUS_API_KEY`, or
`SEC_EDGAR_USER_AGENT`. Each task's subprocess inherits the project root's
existing `.env`, already loaded by `market_sizing_common.config`'s
`load_dotenv()` — one credential-storage mechanism for the whole project
(Phase 11's security review has one surface to check, not two). Airflow
Variables are used only for the non-secret run parameters worth overriding
without a code change (`edgar_target_sic`, `edgar_max_companies`,
`bls_census_target_naics`), each defaulting to Phase 3's own verified values
via Jinja's `var.value.get(key, default)` if unset.

## Decision 2 — EDGAR schedule: weekly (Sunday 06:00 UTC)

10-K/10-Q filings do not land on a single fixed date this DAG could target
directly — SEC deadlines are a *window* after fiscal period-end (large
accelerated filers: 10-Q within 40 days, 10-K within 60 days; other filer
categories get longer windows), and companies in the same SIC universe have
different fiscal year ends, so real new filings arrive on scattered days
across an entire quarter, not all at once. Two extremes were rejected:

- **Daily/hourly** — for any single company, the underlying data changes at
  most 4-5 times a year (three 10-Qs + one 10-K); a daily cron would be
  several hundred near-identical re-pulls a quarter for data with that
  low a real change rate, plus needlessly increased request volume against a
  government API that actively polices fair use (see Decision 3).
- **Monthly** — would let a newly-filed 10-K/10-Q sit unpicked-up for up to
  four weeks, too coarse given filings are the entire reason this collector
  exists.

**Weekly** is the coarsest cadence that still catches a newly-filed 10-K/10-Q
within days rather than weeks, at genuinely low request cost (the EDGAR
client already self-throttles to ~0.15s/request, well under SEC's ~10 req/s
guidance — see `collectors/edgar/src/edgar_collector/client.py`).

## Decision 3 — BLS/Census schedule: monthly (1st of month, 08:00 UTC)

Sourced directly (not assumed) while writing this DAG:

- **BLS QCEW** national data releases **quarterly**, on specific published
  dates roughly 5 months after each quarter's close — e.g. Q1 2026 data
  released 2026-08-28, Q2 2026 on 2026-12-02
  ([bls.gov/cew/release-calendar.htm](https://www.bls.gov/cew/release-calendar.htm)).
- **Census's Economic Census** (`ecnbasic`, this collector's receipts source)
  runs on a **5-year** cycle (2012/2017/2022/2027...), with detailed data
  trickling out over roughly the 18 months following each census
  ([census.gov/programs-surveys/economic-census/year.html](https://www.census.gov/programs-surveys/economic-census/year.html)).

Neither source changes on anything close to a daily/weekly cadence. Monthly
is the coarsest schedule that still reliably picks up each new QCEW quarterly
release within a few weeks of its (slightly shifting) publication date,
without hardcoding BLS's exact release calendar into this DAG — while being a
low-cost no-op most months for Census, whose cycle is measured in years.

## Decision 4 — Retry policy

Both DAGs share the same `default_args`:

```python
retries=3
retry_delay=timedelta(minutes=15)
retry_exponential_backoff=True
max_retry_delay=timedelta(hours=2)
max_active_runs=1  # (DAG-level)
```

Bounded, not zero and not infinite: a transient network blip or a momentary
5xx from EDGAR/BLS/Census shouldn't fail an entire scheduled run, but SEC
EDGAR explicitly polices its fair-access policy (rate-limits/blocks
non-compliant callers — see `collectors/edgar/src/edgar_collector/client.py`
module docstring) and the one thing this retry policy must never do is
hammer it with tight, immediate retries after a 429/403. 15-minute initial
backoff growing exponentially to a 2-hour ceiling gives a real outage or rate
limit meaningful cool-off time between attempts, while 3 retries (4 attempts
total) is enough to ride out a short-lived blip without masking a genuinely
broken run for hours. `max_active_runs=1` per DAG additionally guarantees a
slow-to-finish or retrying run is never joined by a second concurrent run
hitting the same external API at the same time — request-level throttling
(already built into both HTTP clients) and this coarser DAG-level retry
policy are complementary, not duplicated: the client avoids triggering a rate
limit in the first place; Airflow's retry policy handles the case where one
gets hit anyway.

`email_on_failure=False` / `email_on_retry=False`: no SMTP relay is
configured for this local instance; a real failure/retry is visible in the
Airflow UI's own DAG-run state, which is what was actually checked during
verification below.

## Decision 5 — Airflow version and how this was verified without Docker

**Airflow 3.3.1**, the current stable release as of this build, installed via
`uv pip install "apache-airflow==3.3.1" --constraint
".../constraints-3.3.1/constraints-3.11.txt"` into a dedicated venv
(`orchestration/.venv-airflow`) kept separate from the collectors' workspace
(see Decision 1). A fresh `pip install apache-airflow` today would default to
this same major version, so this is what Ethan would get running this
locally regardless of what this sandbox chose.

**No reachable Docker daemon in this sandbox** — the same disclosed gap
Phase 3 already hit (Docker Desktop not present under a discoverable name;
`colima start` fails on a Rosetta/lima architecture mismatch on this
machine). Airflow's own most common local/dev path is Docker Compose, but
Airflow also has a first-class, fully-Docker-free **standalone mode**
(`airflow standalone`: webserver/api-server + scheduler + triggerer + DAG
processor together, SQLite metadata DB) — this is what was actually used, not
a improvised workaround.

### What was actually triggered and verified (real APIs, real Snowflake — not just "the DAG parses")

1. **Both DAG files parse with zero import errors** and correctly compute
   their cron schedules (`DagBag(dag_folder=...)` showed
   `import_errors: {}`, `CronTriggerTimetable(expression='0 6 * * 0', ...)`
   for EDGAR, `expression='0 8 1 * *'` for BLS/Census, and correct
   next-run-after values).
2. **Both DAGs were triggered for real** (`airflow dags trigger
   edgar_xbrl_collector` / `bls_census_collector`) against the live SEC
   EDGAR/BLS/Census APIs and the real `MARKET_SIZING_DB` Snowflake account —
   task logs show the actual collector output (`edgar: discovered 100 CIKs
   for SIC 7372`, `... CIK 935036 (ACI WORLDWIDE, INC.) -> 229 normalized
   fact rows`, `bls: industry code 511210 not published ... fell back to
   51`, `census: NAICS 511210 (vintage 2017) -> 1 rows`), ending
   `Command exited with return code 0` and DAG-run state `success`.
3. **Independently confirmed by a fresh read-back query** against Snowflake
   (not just trusting the collectors' own log lines, same discipline as
   Phase 3's decision doc), run *after* the Airflow-triggered pulls:
   `SEC_SIC_INDEX` 200 rows, `EDGAR_COMPANIES` 50, `EDGAR_XBRL_FACTS` 1,618,
   `BLS_QCEW_INDUSTRY` 12, `CENSUS_INDUSTRY_RECEIPTS` 3 — each exactly double
   or triple Phase 3's original verified counts (100/25/809/4/1), consistent
   with the raw layer's intentionally append-only landing design (see
   decision 0003) plus this session's real Airflow-triggered runs on top,
   with `MAX(INGESTED_AT)`/`MAX(DISCOVERED_AT)` timestamps landing at
   2026-08-14 04:02-04:03 UTC — this session's actual run time, not stale
   data.
4. **Retry behavior verified two ways**:
   - A **real, unplanned failure** surfaced during this same verification
     pass (see "A real bug this phase found" below): the first live
     `edgar_xbrl_collector` trigger genuinely failed, Airflow correctly moved
     the task to `up_for_retry`, and after the underlying bug was fixed, a
     manually-forced retry (`airflow tasks clear`) succeeded — real evidence
     of the retry path, not staged.
   - A **deliberate, temporary smoke-test DAG**
     (`zzz_retry_smoketest`, `retries=2`, `retry_delay=10s`, exponential
     backoff, `bash_command="... exit 1"` — never committed, deleted
     immediately after this check) was triggered to observe the *terminal*
     failure path end to end: attempt 1 failed at `04:05:42`, attempt 2 at
     `04:06:03` (~21s later), attempt 3 at `04:06:35` (~32s later, backoff
     growing as configured), then the task instance reached `failed` and the
     **DAG run itself reached a real terminal `failed` state**
     (`airflow dags list-runs` showing `state: failed`) — proving retries are
     genuinely bounded (not infinite) and a real failure surfaces as a real
     failure, not a silently-stuck run.

### A real bug this phase found (worth recording, not just the fix)

Every scheduled task run of `uv run --package ... python -m ...` (without
`--no-sync`) failed with `ModuleNotFoundError: No module named
'edgar_collector'` — the collector's own editable install, working fine when
run directly from an interactive shell, broke specifically when invoked from
Airflow's background process tree. Root cause (confirmed by direct
reproduction): the collectors' workspace `.venv`'s hatchling-generated
editable-install `.pth` files (`_editable_impl_*.pth`) are named with a
leading underscore, and CPython's `site.py` treats any `.pth` file carrying
the macOS filesystem-level `UF_HIDDEN` flag as "hidden" and silently skips
processing it (`Skipping hidden .pth file: ...`, confirmed via `python -v`).
Something in this sandbox's process tree sets that flag specifically on files
(re-)written by `uv run`'s implicit sync step when invoked from a
backgrounded/detached subprocess (reproduced directly: a plain `.venv/bin/python
-c "import edgar_collector"` immediately after a fresh, foreground `uv sync
--all-packages` worked; the *identical* import inside a `nohup bash -c
"uv run --package ... python -c ..."` subprocess — mirroring exactly what
Airflow's `BashOperator` does — failed, and re-flagged the same `.pth` files
hidden again). Fixed by adding `--no-sync` to both DAGs' `bash_command`
(`uv run --no-sync ...`): this tells `uv run` to use the workspace `.venv`
exactly as a prior `uv sync --all-packages` left it, skipping the
implicit re-sync/re-link step entirely — both faster (no per-run dependency
resolution) and immune to whatever in this sandbox's process tree was
re-corrupting the `.pth` files on each implicit sync. Documented as a
one-time setup prerequisite in `orchestration/README.md`
(`uv sync --all-packages` must be (re-)run manually after any collector
dependency change, since scheduled runs no longer do it implicitly).

**Disclosed as an open question, not silently resolved**: this specific
failure mode is tied to an observed interaction between this sandbox's
process-sandboxing behavior and `uv`'s implicit-sync file materialization —
it was reproduced consistently here, but whether the same `UF_HIDDEN`
attribution occurs on Ethan's own local machine (a different, non-sandboxed
process tree) is unconfirmed. The `--no-sync` fix is correct and beneficial
either way (faster, more predictable scheduled runs), so it is not a fragile
workaround — but if `uv sync --all-packages` is ever skipped as a setup step
on a real deployment, the failure mode this section describes is the first
thing to check.

## Consequences

Both DAGs are real, parse cleanly, and were triggered against live external
APIs and the real Snowflake account with independently-verified row counts —
not a synthetic or mocked verification pass. Retry/backoff and terminal
failure behavior were both observed directly, one real (an actual bug) and
one deliberately staged (the temporary smoke-test DAG) to specifically
exercise the bounded-retries-then-fail path the real DAGs would hit under a
genuine EDGAR/BLS/Census outage.

**What remains genuinely unverified**: the official `apache/airflow` Docker
Compose deployment path itself (multi-container networking, the official
image's own init/entrypoint scripts, a Postgres-backed metadata DB instead of
this session's SQLite) — same category of gap Phase 3 disclosed for its own
Dockerfiles. `orchestration/.venv-airflow` and `orchestration/airflow_home`
are both gitignored (local-only state); `orchestration/dags/*.py` and this
decision doc are the actual deliverable. Left for Ethan to confirm locally,
or for `devops` to pick up directly as a container-based deployment target
once Phase 14 is reached — the DAG code itself has no local-standalone-only
dependency that would need to change for that.

Also carried forward, not resolved here: the raw landing tables' append-only
design (Decision 0003) means every scheduled run adds new rows rather than
upserting/overwriting — correct for this raw/bronze layer's own stated
philosophy, but means Phase 5's dbt marts (not this phase) own deduplicating
to "latest per key" via `INGESTED_AT`/`DISCOVERED_AT`, not Airflow.

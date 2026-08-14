# Phase 4 — Airflow orchestration

Two DAGs schedule Phase 3's already-built, already-tested collectors. Neither
DAG contains collection logic — both shell out to the exact `uv run ...
python -m <collector>` entrypoint `collectors/edgar/Dockerfile` and
`collectors/bls_census/Dockerfile` already use as their `ENTRYPOINT`.

| DAG | File | Schedule | Lands into |
|---|---|---|---|
| `edgar_xbrl_collector` | `dags/edgar_xbrl_collector_dag.py` | weekly, Sunday 06:00 UTC | `RAW.SEC_SIC_INDEX`, `RAW.EDGAR_COMPANIES`, `RAW.EDGAR_XBRL_FACTS` |
| `bls_census_collector` | `dags/bls_census_collector_dag.py` | monthly, 1st 08:00 UTC | `RAW.BLS_QCEW_INDUSTRY`, `RAW.CENSUS_INDUSTRY_RECEIPTS` |

Full schedule and retry-policy reasoning:
[`docs/decisions/0004-phase4-airflow-orchestration.md`](../docs/decisions/0004-phase4-airflow-orchestration.md).

## Why no Docker

Airflow's own recommended local path is `apache/airflow`'s Docker Compose
setup, but this sandbox has no reachable Docker daemon (same disclosed gap as
Phase 3 — see `docs/decisions/0003-...md`'s Consequences section). Verified
instead via a genuinely local `pip`/`uv`-installed Airflow running in
**standalone mode** (webserver/api-server + scheduler + triggerer + DAG
processor, all in one process group, SQLite metadata DB) — no Docker
required. This is Airflow's own documented path for local/dev use, not a
workaround invented for this sandbox. See the decision doc for exactly what
was triggered and verified this way, and what a real Docker Compose
deployment would still need separate confirmation on (mainly: multi-container
networking and the official image's own entrypoint scripts, neither of which
standalone mode exercises).

## One-time setup (Ethan, local machine)

```bash
cd public-company-market-sizing-benchmark

# 1. Make sure the collectors' own workspace venv is fully synced — the DAGs
#    run `uv run --no-sync`, which deliberately does NOT re-resolve/re-install
#    on every scheduled run (see the decision doc's "environment corruption"
#    note for why). Re-run this after any collector dependency change.
uv sync --all-packages

# 2. A separate, isolated Python env for Airflow itself — kept apart from the
#    collectors' workspace deliberately, so Airflow's own (large, fast-moving)
#    dependency set never collides with collectors/*'s pinned versions.
uv venv orchestration/.venv-airflow --python 3.11
uv pip install --python orchestration/.venv-airflow/bin/python "apache-airflow==3.3.1" \
    --constraint "https://raw.githubusercontent.com/apache/airflow/constraints-3.3.1/constraints-3.11.txt"
```

## Running it

```bash
export AIRFLOW_HOME="$(pwd)/orchestration/airflow_home"
export AIRFLOW__CORE__DAGS_FOLDER="$(pwd)/orchestration/dags"
export AIRFLOW__CORE__LOAD_EXAMPLES=False
export PATH="$(pwd)/orchestration/.venv-airflow/bin:$PATH"

airflow standalone
```

First run prints an admin password to the log (or
`orchestration/airflow_home/simple_auth_manager_passwords.json.generated`);
the UI is at `http://localhost:8080`. Both DAGs start **paused** (Airflow's
own default for newly-discovered DAGs) — unpause from the UI, or:

```bash
airflow dags unpause edgar_xbrl_collector
airflow dags unpause bls_census_collector
```

Credentials (Snowflake, `CENSUS_API_KEY`, `SEC_EDGAR_USER_AGENT`) are **not**
duplicated into Airflow Connections/Variables. Each task's `uv run` inherits
the project root's existing `.env` the collectors already load via
`python-dotenv` (`market_sizing_common.config`) — one credential-storage
mechanism for the whole project, not two. Airflow Variables are used only for
the two non-secret run parameters that are genuinely useful to override
without a code change: `edgar_target_sic` / `edgar_max_companies` /
`bls_census_target_naics` (all default to Phase 3's own verified values if
unset).

## What was actually verified (this session, real APIs + real Snowflake)

Both DAGs were triggered for real via `airflow dags trigger` against the live
SEC EDGAR / BLS / Census APIs and the real `MARKET_SIZING_DB` Snowflake
account — not just DAG-file parsing. Full detail, including a real bug this
verification pass caught and fixed, is in
`docs/decisions/0004-phase4-airflow-orchestration.md`.

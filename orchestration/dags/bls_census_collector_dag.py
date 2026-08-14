"""Phase 4 orchestration: schedules Phase 3's BLS QCEW + Census Economic
Census collector (`collectors/bls_census`) — no collection logic lives here,
this DAG only shells out to the exact, already-tested
`uv run ... python -m bls_census_collector` entrypoint (the same one
`collectors/bls_census/Dockerfile`'s ENTRYPOINT and Phase 3's own live
verification both used). `bls_census_collector.main.run()` already pulls both
sources (BLS QCEW + Census) in one process — one task, not two, to match that
existing entrypoint rather than splitting it apart in orchestration code.

Lands into `MARKET_SIZING_DB.RAW.BLS_QCEW_INDUSTRY` and
`RAW.CENSUS_INDUSTRY_RECEIPTS`.

## Schedule: monthly (1st of month, 08:00 UTC)

Both government sources this collector reads publish on release cadences far
slower than any daily/hourly cron would justify (see
docs/decisions/0004-phase4-airflow-orchestration.md for the sourced dates):

- BLS QCEW national data is released **quarterly**, on specific published
  dates roughly 5 months after each quarter's close (e.g. Q1 2026 data
  released 2026-08-28; Q2 2026 on 2026-12-02 — bls.gov/cew/release-calendar.htm).
- Census's Economic Census (the `ecnbasic` receipts dataset this collector's
  `CENSUS_INDUSTRY_RECEIPTS` table reads) runs on a **5-year** cycle
  (2012/2017/2022/2027...), with detailed data trickling out over the ~18
  months following each census.

Monthly polling is the coarsest cadence that still reliably picks up each new
QCEW quarterly release within weeks of publication (BLS's exact release date
shifts by a few days quarter to quarter, and there is no realistic way to
target it exactly without hardcoding BLS's release calendar into this DAG),
while being essentially a low-cost no-op most months for Census, whose
release cycle is measured in years, not months.

See docs/decisions/0004-phase4-airflow-orchestration.md for the retry-policy
rationale shared with the EDGAR DAG.
"""
from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path

from airflow.providers.standard.operators.bash import BashOperator
from airflow.sdk import DAG

# orchestration/dags/bls_census_collector_dag.py -> orchestration/dags -> orchestration -> project root
PROJECT_ROOT = Path(__file__).resolve().parents[2]

default_args = {
    "owner": "market-sizing-benchmark",
    "retries": 3,
    "retry_delay": timedelta(minutes=15),
    "retry_exponential_backoff": True,
    "max_retry_delay": timedelta(hours=2),
    "email_on_failure": False,
    "email_on_retry": False,
}

with DAG(
    dag_id="bls_census_collector",
    description=(
        "BLS QCEW + Census Economic Census collector -> MARKET_SIZING_DB.RAW "
        "(BLS_QCEW_INDUSTRY, CENSUS_INDUSTRY_RECEIPTS)"
    ),
    default_args=default_args,
    schedule="0 8 1 * *",  # monthly, 1st of month 08:00 UTC — see module docstring
    start_date=datetime(2026, 8, 1),
    catchup=False,
    max_active_runs=1,
    dagrun_timeout=timedelta(hours=1),
    tags=["market-sizing", "collector", "bls", "census", "phase-4"],
) as dag:
    run_bls_census_collector = BashOperator(
        task_id="run_bls_census_collector",
        # --no-sync: see the matching comment in edgar_xbrl_collector_dag.py —
        # reuse the workspace .venv as `uv sync --all-packages` (one-time
        # setup, orchestration/README.md) already left it.
        bash_command="uv run --no-sync --package market-sizing-bls-census-collector python -m bls_census_collector",
        cwd=str(PROJECT_ROOT),
        execution_timeout=timedelta(minutes=25),
        env={
            "BLS_CENSUS_TARGET_NAICS": "{{ var.value.get('bls_census_target_naics', '511210') }}",
        },
        append_env=True,
    )

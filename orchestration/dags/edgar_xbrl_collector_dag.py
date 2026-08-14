"""Phase 4 orchestration: schedules Phase 3's SEC EDGAR/XBRL collector
(`collectors/edgar`) — no collection logic lives here, this DAG only shells
out to the exact, already-tested `uv run ... python -m edgar_collector`
entrypoint (the same one `collectors/edgar/Dockerfile`'s ENTRYPOINT and
Phase 3's own live verification both used).

Lands into `MARKET_SIZING_DB.RAW.SEC_SIC_INDEX`, `RAW.EDGAR_COMPANIES`,
`RAW.EDGAR_XBRL_FACTS`.

## Schedule: weekly (Sunday 06:00 UTC)

10-K/10-Q filings do not land on a fixed date this DAG could target
precisely — SEC deadlines are a *window* after fiscal period-end (e.g. large
accelerated filers: 10-Q within 40 days, 10-K within 60 days; other filers
get longer windows still), and different companies in the same SIC universe
have different fiscal year ends, so new filings trickle in on scattered days
across an entire quarter rather than arriving all at once. Hourly/daily
polling would mean hundreds of near-identical runs a quarter for data that,
for any single company, changes at most 4-5 times a year (10-Qs + 10-K).
Weekly is the coarsest cadence that still catches a newly filed 10-K/10-Q
within days rather than weeks — see
docs/decisions/0004-phase4-airflow-orchestration.md for the full comparison
against daily/monthly alternatives.

See that same decision doc for the retry-policy rationale (bounded retries
with exponential backoff, respecting SEC's fair-access/rate-limit policy
rather than hammering it).
"""
from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path

from airflow.providers.standard.operators.bash import BashOperator
from airflow.sdk import DAG

# orchestration/dags/edgar_xbrl_collector_dag.py -> orchestration/dags -> orchestration -> project root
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
    dag_id="edgar_xbrl_collector",
    description=(
        "SEC EDGAR/XBRL company-facts collector -> MARKET_SIZING_DB.RAW "
        "(SEC_SIC_INDEX, EDGAR_COMPANIES, EDGAR_XBRL_FACTS)"
    ),
    default_args=default_args,
    schedule="0 6 * * 0",  # weekly, Sunday 06:00 UTC — see module docstring
    start_date=datetime(2026, 8, 10),
    catchup=False,
    max_active_runs=1,
    dagrun_timeout=timedelta(hours=1),
    tags=["market-sizing", "collector", "edgar", "phase-4"],
) as dag:
    run_edgar_collector = BashOperator(
        task_id="run_edgar_collector",
        # --no-sync: reuse the workspace .venv exactly as `uv sync --all-packages`
        # left it (a one-time setup step, see orchestration/README.md) rather
        # than having every scheduled run re-resolve/re-materialize the
        # environment — faster, and avoids a real environment-corruption bug
        # hit while building this DAG (see docs/decisions/0004-...md).
        bash_command="uv run --no-sync --package market-sizing-edgar-collector python -m edgar_collector",
        cwd=str(PROJECT_ROOT),
        execution_timeout=timedelta(minutes=25),
        env={
            "EDGAR_TARGET_SIC": "{{ var.value.get('edgar_target_sic', '7372') }}",
            "EDGAR_MAX_COMPANIES": "{{ var.value.get('edgar_max_companies', '25') }}",
        },
        append_env=True,
    )

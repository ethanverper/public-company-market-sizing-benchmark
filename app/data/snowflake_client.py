"""Read-only Snowflake query layer for the API.

Per `docs/roadmap.md`'s Phase 8 task and `docs/decisions/0008-...md`, this
module runs plain `SELECT`s against Phases 5-6's already-materialized dbt
marts (`MARKET_SIZING_DB.MARTS.*`, `MARKET_SIZING_DB.STAGING.*`) -- it never
invokes `dbt run`/`dbt test` or recomputes anything. This mirrors
`cross-cloud-spend-trace/app/data/loader.py`'s "read already-computed output,
don't re-run the pipeline per request" pattern, adapted to this project's
real architecture: that project's already-computed output is cached Parquet
on disk; this project's is materialized tables in Snowflake, so "don't
recompute" here means "SELECT, don't dbt run", not "read a local file".

Connection reuse: `market_sizing_common.snowflake_io.connect()` (Phase 3's
existing, already-verified connection helper -- same `MARKET_SIZING_SVC`
user / `MARKET_SIZING_READER` role, read-only in practice since this module
only ever issues `SELECT`) is opened once per process and reused across
requests, guarded by a lock (the `snowflake-connector-python` driver is not
documented as safe for concurrent cursor use on one connection). A single
Snowflake connection comfortably serves this app's real traffic shape (a
portfolio dashboard, not a high-concurrency service); reconnects
automatically if the cached connection has gone stale (e.g. an idle
Snowflake session timeout), rather than requiring a process restart.
"""
from __future__ import annotations

import logging
import threading
from typing import Any

from market_sizing_common.snowflake_io import connect

logger = logging.getLogger(__name__)

_conn = None
_lock = threading.Lock()


def _get_connection():
    global _conn
    if _conn is None or _conn.is_closed():
        logger.info("snowflake_client: opening new connection")
        _conn = connect()
    return _conn


def query(sql: str, params: tuple | None = None) -> list[dict[str, Any]]:
    """Runs a read-only SELECT and returns rows as lowercase-keyed dicts
    (Snowflake returns uppercase column names by default; the API's JSON
    contract uses lowercase snake_case throughout, matching the mart column
    names lowercased, not re-mapped)."""
    with _lock:
        conn = _get_connection()
        cur = conn.cursor()
        try:
            cur.execute(sql, params or ())
            columns = [c[0].lower() for c in cur.description]
            return [dict(zip(columns, row)) for row in cur.fetchall()]
        except Exception:
            # A stale/dropped connection is the one failure mode worth a
            # single retry on a fresh connection -- any other error (bad SQL,
            # permissions) should surface, not be silently retried.
            global _conn
            logger.warning("snowflake_client: query failed, retrying once on a fresh connection", exc_info=True)
            _conn = None
            conn = _get_connection()
            cur = conn.cursor()
            cur.execute(sql, params or ())
            columns = [c[0].lower() for c in cur.description]
            return [dict(zip(columns, row)) for row in cur.fetchall()]
        finally:
            cur.close()


def query_one(sql: str, params: tuple | None = None) -> dict[str, Any] | None:
    rows = query(sql, params)
    return rows[0] if rows else None

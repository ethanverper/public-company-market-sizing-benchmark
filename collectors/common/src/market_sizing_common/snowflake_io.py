"""Snowflake connection + raw-schema DDL/load helpers for
`MARKET_SIZING_SVC` / `MARKET_SIZING_READER` (Phase 1's dedicated, least-
privilege service user and role — USAGE + CREATE SCHEMA on `MARKET_SIZING_DB`
and USAGE on the shared `SPEND_LENS_WH` warehouse only; never ACCOUNTADMIN).

Mirrors `cross-cloud-spend-trace/collectors/snowflake/.../client.py`'s
connection pattern, but this project is a Snowflake *sink* (landing raw data
in), not a source (reading Snowflake's own usage metering) — so this module
additionally owns applying `sql/001_raw_schema.sql`'s DDL idempotently and a
small parameterized-insert load helper, which that project's read-only
collector never needed.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path

import snowflake.connector

from .config import require_env

logger = logging.getLogger(__name__)

_SCHEMA_SQL_PATH = Path(__file__).resolve().parents[4] / "sql" / "001_raw_schema.sql"


def connect():
    return snowflake.connector.connect(
        account=require_env("SNOWFLAKE_ACCOUNT"),
        user=require_env("SNOWFLAKE_USER"),
        password=require_env("SNOWFLAKE_PASSWORD"),
        role=require_env("SNOWFLAKE_ROLE"),
        warehouse=require_env("SNOWFLAKE_WAREHOUSE"),
        database="MARKET_SIZING_DB",
        client_session_keep_alive=False,
    )


def ensure_schema(conn) -> None:
    """Applies sql/001_raw_schema.sql idempotently (every statement is
    CREATE ... IF NOT EXISTS). Run at the start of every collector invocation
    so a fresh MARKET_SIZING_DB, or a schema change picked up from a repo
    pull, is always applied before landing data — never a manually-run,
    easily-forgotten one-off step."""
    sql_text = _SCHEMA_SQL_PATH.read_text()
    statements = [s.strip() for s in sql_text.split(";") if s.strip() and not s.strip().startswith("--")]
    cur = conn.cursor()
    try:
        for stmt in statements:
            # Strip full-line leading comments a split-on-";" can leave behind;
            # comment-only fragments have no executable content.
            if not any(line.strip() and not line.strip().startswith("--") for line in stmt.splitlines()):
                continue
            cur.execute(stmt)
        logger.info("snowflake: applied %d DDL statements from %s", len(statements), _SCHEMA_SQL_PATH)
    finally:
        cur.close()


def insert_rows(conn, *, table: str, columns: list[str], rows: list[tuple]) -> int:
    """Parameterized batch insert via `executemany` — deliberately not
    `write_pandas`/`COPY INTO` (which would need a pandas/pyarrow dependency
    and a stage for what is, at this collector's real Phase 3 data volume, a
    few hundred to a few thousand rows per run). Returns the row count
    inserted; a `rows=[]` call is a no-op, not an error (a matched universe
    with zero results for a given SIC/industry code is a valid, honest
    outcome, not a failure)."""
    if not rows:
        return 0
    placeholders = ", ".join(["%s"] * len(columns))
    col_list = ", ".join(columns)
    sql = f"INSERT INTO MARKET_SIZING_DB.RAW.{table} ({col_list}) VALUES ({placeholders})"
    cur = conn.cursor()
    try:
        cur.executemany(sql, rows)
        logger.info("snowflake: inserted %d rows into RAW.%s", len(rows), table)
        return len(rows)
    finally:
        cur.close()


def now_utc() -> datetime:
    return datetime.now(timezone.utc)

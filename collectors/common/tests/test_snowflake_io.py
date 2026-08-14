"""Unit tests for market_sizing_common.snowflake_io.parse_ddl_statements —
a regression test for a real bug caught while live-verifying Phase 3 against
Snowflake: a naive split-on-";" over sql/001_raw_schema.sql's raw text broke
on semicolons inside ordinary prose comments (e.g. "comma-joined; a company
can have >1"), producing a corrupted statement that failed with
`SQL compilation error: syntax error ... unexpected 'a'` against the real
Snowflake account."""
from __future__ import annotations

from market_sizing_common.snowflake_io import parse_ddl_statements


def test_semicolon_inside_line_comment_does_not_split_statement():
    sql = """
CREATE TABLE FOO (
    A VARCHAR,  -- comma-joined; a company can have >1
    B VARCHAR
);
CREATE TABLE BAR (
    C VARCHAR
);
"""
    statements = parse_ddl_statements(sql)
    assert len(statements) == 2
    assert "CREATE TABLE FOO" in statements[0]
    assert "A VARCHAR" in statements[0] and "B VARCHAR" in statements[0]
    # The comment's prose must be fully gone, not just the part after ';'.
    assert "a company can have" not in statements[0]
    assert "CREATE TABLE BAR" in statements[1]


def test_real_schema_file_parses_into_exactly_the_expected_statement_count():
    from pathlib import Path

    sql_path = Path(__file__).resolve().parents[3] / "sql" / "001_raw_schema.sql"
    sql_text = sql_path.read_text()
    statements = parse_ddl_statements(sql_text)
    # 1 CREATE SCHEMA + 5 CREATE TABLE statements, per sql/001_raw_schema.sql.
    assert len(statements) == 6
    assert statements[0].startswith("CREATE SCHEMA")
    for stmt in statements[1:]:
        assert stmt.startswith("CREATE TABLE")
        assert "a company can have" not in stmt  # the exact bug this regresses


def test_full_line_comments_are_dropped_entirely():
    sql = """
-- this is a header comment with a ; semicolon in it
-- another comment; more prose
CREATE SCHEMA IF NOT EXISTS FOO;
"""
    statements = parse_ddl_statements(sql)
    assert len(statements) == 1
    assert statements[0] == "CREATE SCHEMA IF NOT EXISTS FOO"

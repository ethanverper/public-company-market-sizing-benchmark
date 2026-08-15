"""Parameterized read-only queries against Phases 5-6's real dbt marts.

Every function here is a plain `SELECT` against `MARKET_SIZING_DB.MARTS.*` /
`MARKET_SIZING_DB.STAGING.*` -- no arithmetic happens in this file that
those marts didn't already compute (per this project's standing "no
re-derivation outside the marts" discipline, decisions 0005/0006). `sic` is
always bound as a query parameter (`%s`), never string-interpolated, even
though it also passes through `app/api/schemas.py`'s constrained-input
validation one layer up -- defense in depth, matching
`cross-cloud-spend-trace/app/api/routes.py`'s own established pattern.
"""
from __future__ import annotations

from typing import Any

from app.data.snowflake_client import query, query_one


def list_sic_codes() -> list[dict[str, Any]]:
    """The real, constrained SIC universe for the Inputs combobox (rule 2),
    sourced from `stg_edgar__sic_index` -- the full known EDGAR SIC->CIK
    discovery universe (every CIK the collector *discovered* as matching a
    target SIC, per `docs/decisions/0006-...md`), not an arbitrary/curated
    list. `known_filer_count` is the full discovered universe;
    `resolved_filer_count` is how many of those actually have a computed
    row in `mart_comp_financials` (i.e. survived `EDGAR_MAX_COMPANIES` and
    resolved financials) -- both surfaced so a visitor can see the gap
    rule 7 requires disclosing, not just a bare code list."""
    sql = """
        select
            si.sic,
            coalesce(max(c.sic_description), 'Unknown') as sic_description,
            count(distinct si.cik) as known_filer_count,
            count(distinct cf.cik) as resolved_filer_count,
            min(si.discovered_at) as first_discovered_at,
            max(si.discovered_at) as last_discovered_at
        from MARKET_SIZING_DB.STAGING.STG_EDGAR__SIC_INDEX si
        left join MARKET_SIZING_DB.STAGING.STG_EDGAR__COMPANIES c
            on c.sic = si.sic
        left join MARKET_SIZING_DB.MARTS.MART_COMP_FINANCIALS cf
            on cf.sic = si.sic and cf.cik = si.cik
        group by si.sic
        order by si.sic
    """
    return query(sql)


def get_tam_estimate(sic: str, fiscal_year: int | None = None) -> dict[str, Any] | None:
    if fiscal_year is not None:
        sql = """
            select * from MARKET_SIZING_DB.MARTS.MART_TAM_ESTIMATE
            where sic = %s and fiscal_year = %s
        """
        return query_one(sql, (sic, fiscal_year))
    sql = """
        select * from MARKET_SIZING_DB.MARTS.MART_TAM_ESTIMATE
        where sic = %s and is_most_recent_fiscal_year = true
    """
    return query_one(sql, (sic,))


def get_tam_history(sic: str) -> list[dict[str, Any]]:
    sql = """
        select * from MARKET_SIZING_DB.MARTS.MART_TAM_ESTIMATE
        where sic = %s
        order by fiscal_year asc
    """
    return query(sql, (sic,))


def resolve_latest_fiscal_year(sic: str) -> int | None:
    row = query_one(
        """
        select fiscal_year from MARKET_SIZING_DB.MARTS.MART_TAM_ESTIMATE
        where sic = %s and is_most_recent_fiscal_year = true
        """,
        (sic,),
    )
    return row["fiscal_year"] if row else None


def get_company_financials(sic: str, fiscal_year: int) -> list[dict[str, Any]]:
    sql = """
        select * from MARKET_SIZING_DB.MARTS.MART_COMP_FINANCIALS
        where sic = %s and fiscal_year = %s
        order by revenue desc nulls last
    """
    return query(sql, (sic, fiscal_year))


def get_peer_benchmark(sic: str, fiscal_year: int) -> list[dict[str, Any]]:
    sql = """
        select * from MARKET_SIZING_DB.MARTS.MART_COMP_PEER_BENCHMARK
        where sic = %s and fiscal_year = %s
        order by metric_name, entity_name
    """
    return query(sql, (sic, fiscal_year))


def get_peer_benchmark_stats(sic: str, fiscal_year: int) -> list[dict[str, Any]]:
    sql = """
        select * from MARKET_SIZING_DB.MARTS.MART_PEER_BENCHMARK_STATS
        where sic = %s and fiscal_year = %s
        order by metric_category, metric_name
    """
    return query(sql, (sic, fiscal_year))


def get_companies(sic: str) -> list[dict[str, Any]]:
    sql = """
        select cik, entity_name, sic, sic_description, tickers, exchanges,
               category, fiscal_year_end, source_url
        from MARKET_SIZING_DB.STAGING.STG_EDGAR__COMPANIES
        where sic = %s
        order by entity_name
    """
    return query(sql, (sic,))

"""Parses BLS QCEW CSV responses and Census Economic Census JSON responses
into the row shapes landed into `MARKET_SIZING_DB.RAW`.
"""
from __future__ import annotations

import csv
import io
import logging

from market_sizing_common.snowflake_io import now_utc

from .client import BlsQcewClient, CensusClient

logger = logging.getLogger(__name__)

BLS_QCEW_INDUSTRY_COLUMNS = [
    "REQUESTED_INDUSTRY_CODE", "RESOLVED_INDUSTRY_CODE", "RESOLUTION_FELL_BACK",
    "AREA_FIPS", "OWN_CODE", "AGGLVL_CODE", "YEAR", "QTR",
    "ANNUAL_AVG_ESTABS", "ANNUAL_AVG_EMPLVL", "TOTAL_ANNUAL_WAGES", "AVG_ANNUAL_PAY",
    "DISCLOSURE_CODE", "SOURCE_URL", "INGESTED_AT",
]

CENSUS_INDUSTRY_RECEIPTS_COLUMNS = [
    "NAICS_CODE", "NAICS_LABEL", "DATASET", "VINTAGE_YEAR", "GEO_LEVEL",
    "RECEIPTS", "ESTABLISHMENTS", "EMPLOYEES", "ANNUAL_PAYROLL", "SOURCE_URL", "INGESTED_AT",
]


def _num(value: str | None) -> float | None:
    if value in (None, "", "N"):
        return None
    try:
        return float(value)
    except ValueError:
        return None


def collect_bls_qcew(client: BlsQcewClient, industry_code: str, *, year: int) -> list[tuple]:
    """National-level (area_fips='US000') QCEW rows across every ownership
    sector (federal/state/local government + private) for the requested
    industry code, falling back per `client.qcew_industry_national`'s
    documented digit-walk when the exact code isn't nationally published."""
    csv_text, resolved_code, fell_back, source_url = client.qcew_industry_national(year, industry_code)
    reader = csv.DictReader(io.StringIO(csv_text))
    ingested_at = now_utc()
    rows: list[tuple] = []
    for row in reader:
        if row.get("area_fips") != "US000":
            continue
        rows.append(
            (
                industry_code,
                resolved_code,
                fell_back,
                row.get("area_fips"),
                row.get("own_code"),
                row.get("agglvl_code"),
                int(row.get("year") or year),
                row.get("qtr"),
                _num(row.get("annual_avg_estabs")),
                _num(row.get("annual_avg_emplvl")),
                _num(row.get("total_annual_wages")),
                _num(row.get("avg_annual_pay")),
                row.get("disclosure_code"),
                source_url,
                ingested_at,
            )
        )
    logger.info(
        "bls: industry %s (resolved %s, fell_back=%s) -> %d national rows",
        industry_code, resolved_code, fell_back, len(rows),
    )
    return rows


def collect_census_receipts(client: CensusClient, naics_code: str, *, vintage_year: int = 2017) -> list[tuple]:
    records, source_url = client.economic_census_receipts(naics_code, vintage_year=vintage_year)
    ingested_at = now_utc()
    rows: list[tuple] = []
    for r in records:
        rows.append(
            (
                r.get("NAICS2017"),
                None,  # NAICS2017_LABEL isn't a queryable variable on this dataset; left for a label join downstream
                "ecnbasic",
                vintage_year,
                "us",
                _num(r.get("RCPTOT")),
                _num(r.get("ESTAB")),
                _num(r.get("EMP")),
                _num(r.get("PAYANN")),
                source_url,
                ingested_at,
            )
        )
    logger.info("census: NAICS %s (vintage %s) -> %d rows", naics_code, vintage_year, len(rows))
    return rows

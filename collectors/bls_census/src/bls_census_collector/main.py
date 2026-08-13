from __future__ import annotations

import logging
import os
from datetime import date

from market_sizing_common.config import optional_env
from market_sizing_common.snowflake_io import connect, ensure_schema, insert_rows

from .client import BlsQcewClient, CensusClient
from .collect import (
    BLS_QCEW_INDUSTRY_COLUMNS,
    CENSUS_INDUSTRY_RECEIPTS_COLUMNS,
    collect_bls_qcew,
    collect_census_receipts,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


def run() -> None:
    naics = os.environ.get("BLS_CENSUS_TARGET_NAICS", "511210")
    qcew_year = int(os.environ.get("BLS_QCEW_YEAR", str(date.today().year - 1)))
    census_vintage = int(os.environ.get("CENSUS_VINTAGE_YEAR", "2017"))

    bls_client = BlsQcewClient()
    bls_rows = collect_bls_qcew(bls_client, naics, year=qcew_year)

    census_rows: list[tuple] = []
    if optional_env("CENSUS_API_KEY") is None:
        logger.warning(
            "census: CENSUS_API_KEY not set — skipping Census Economic Census receipts pull. "
            "Census's API requires a key for every dataset this project uses (verified live; "
            "see bls_census_collector.client's module docstring). Set CENSUS_API_KEY in .env "
            "and re-run to land real receipts data."
        )
    else:
        census_client = CensusClient()
        census_rows = collect_census_receipts(census_client, naics, vintage_year=census_vintage)

    conn = connect()
    try:
        ensure_schema(conn)
        insert_rows(conn, table="BLS_QCEW_INDUSTRY", columns=BLS_QCEW_INDUSTRY_COLUMNS, rows=bls_rows)
        insert_rows(conn, table="CENSUS_INDUSTRY_RECEIPTS", columns=CENSUS_INDUSTRY_RECEIPTS_COLUMNS, rows=census_rows)
    finally:
        conn.close()

    logger.info(
        "bls_census: run complete — NAICS %s: %d BLS QCEW rows, %d Census receipts rows",
        naics, len(bls_rows), len(census_rows),
    )


if __name__ == "__main__":
    run()

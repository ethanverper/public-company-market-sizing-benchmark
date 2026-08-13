from __future__ import annotations

import logging
import os

from market_sizing_common.snowflake_io import connect, ensure_schema, insert_rows

from .client import EdgarClient
from .collect import (
    EDGAR_COMPANIES_COLUMNS,
    EDGAR_XBRL_FACTS_COLUMNS,
    SEC_SIC_INDEX_COLUMNS,
    collect_sic_universe,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


def run() -> None:
    sic = os.environ.get("EDGAR_TARGET_SIC", "7372")
    max_companies = int(os.environ.get("EDGAR_MAX_COMPANIES", "25"))

    client = EdgarClient()
    sic_index_rows, company_rows, fact_rows = collect_sic_universe(client, sic, max_companies=max_companies)

    conn = connect()
    try:
        ensure_schema(conn)
        insert_rows(conn, table="SEC_SIC_INDEX", columns=SEC_SIC_INDEX_COLUMNS, rows=sic_index_rows)
        insert_rows(conn, table="EDGAR_COMPANIES", columns=EDGAR_COMPANIES_COLUMNS, rows=company_rows)
        insert_rows(conn, table="EDGAR_XBRL_FACTS", columns=EDGAR_XBRL_FACTS_COLUMNS, rows=fact_rows)
    finally:
        conn.close()

    logger.info(
        "edgar: run complete — SIC %s: %d discovered CIKs, %d companies enriched, %d normalized fact rows",
        sic, len(sic_index_rows), len(company_rows), len(fact_rows),
    )


if __name__ == "__main__":
    run()

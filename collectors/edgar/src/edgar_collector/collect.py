"""Builds the SIC-code company universe (decision 0002 issue-tree node B1),
pulls each matched filer's XBRL company-facts, and runs the tag-normalization
engine (`market_sizing_common.xbrl_concepts`) to produce the rows landed into
`MARKET_SIZING_DB.RAW`.
"""
from __future__ import annotations

import logging
import re
from datetime import date, datetime

from market_sizing_common.snowflake_io import now_utc
from market_sizing_common.xbrl_concepts import resolve_all

from .client import EdgarClient

logger = logging.getLogger(__name__)

_CIK_RE = re.compile(r"<cik>0*(\d+)</cik>")


def discover_ciks_for_sic(client: EdgarClient, sic: str, *, count: int = 100) -> list[int]:
    """Parses `browse-edgar`'s Atom feed for a SIC code down to the list of
    CIKs it references. Regex over `<cik>...</cik>` rather than a full XML
    parse: this feed's `<entry title="...">` / `<company-info name="...">`
    attribute values contain literal un-escaped Perl-array-reference text
    (`ARRAY(0x...)`) in real live responses (confirmed while building this
    collector) — a full XML parser handles that fine syntactically, but the
    attribute values are useless anyway, so a direct regex over the one
    reliable element avoids depending on SEC's feed staying well-formed."""
    text = client.sic_index_atom(sic, count=count)
    ciks = [int(m) for m in _CIK_RE.findall(text)]
    logger.info("edgar: discovered %d CIKs for SIC %s", len(ciks), sic)
    return ciks


def build_company_row(cik: int, submission: dict, source_url: str) -> tuple:
    tickers = submission.get("tickers") or []
    exchanges = submission.get("exchanges") or []
    return (
        cik,
        submission.get("name"),
        submission.get("sic"),
        submission.get("sicDescription"),
        submission.get("fiscalYearEnd"),
        submission.get("category"),
        ",".join(tickers) if tickers else None,
        ",".join(e for e in exchanges if e) if exchanges else None,
        source_url,
        now_utc(),
    )


def build_fact_rows(cik: int, company_facts: dict) -> list[tuple]:
    _, raw_facts = resolve_all(company_facts)
    ingested_at = now_utc()
    rows = []
    for f in raw_facts:
        rows.append(
            (
                cik,
                f.canonical_concept,
                f.xbrl_tag,
                "us-gaap",
                "USD",
                f.candidate_rank,
                f.is_resolved_primary,
                f.period_start,
                f.period_end,
                f.fiscal_year_label,
                f.fiscal_period_label,
                f.value,
                f.form,
                f.accession_number,
                f.filed_date,
                f.frame,
                ingested_at,
            )
        )
    return rows


EDGAR_COMPANIES_COLUMNS = [
    "CIK", "ENTITY_NAME", "SIC", "SIC_DESCRIPTION", "FISCAL_YEAR_END",
    "CATEGORY", "TICKERS", "EXCHANGES", "SOURCE_URL", "INGESTED_AT",
]

SEC_SIC_INDEX_COLUMNS = ["SIC", "CIK", "SOURCE_URL", "DISCOVERED_AT"]

EDGAR_XBRL_FACTS_COLUMNS = [
    "CIK", "CANONICAL_CONCEPT", "XBRL_TAG", "TAXONOMY", "UNIT",
    "RESOLUTION_RANK", "IS_RESOLVED_PRIMARY", "PERIOD_START", "PERIOD_END",
    "FISCAL_YEAR_LABEL", "FISCAL_PERIOD_LABEL", "VALUE", "FORM",
    "ACCESSION_NUMBER", "FILED_DATE", "FRAME", "INGESTED_AT",
]


def collect_sic_universe(
    client: EdgarClient, sic: str, *, max_companies: int
) -> tuple[list[tuple], list[tuple], list[tuple]]:
    """Runs the full Phase 3 EDGAR collection pass for one SIC code: discover
    the CIK universe, enrich with submissions metadata, pull + normalize
    XBRL facts per company (capped at `max_companies` — see
    EDGAR_MAX_COMPANIES in .env.example for why). Returns
    (sic_index_rows, company_rows, fact_rows)."""
    source_url = (
        "https://www.sec.gov/cgi-bin/browse-edgar"
        f"?action=getcompany&SIC={sic}&type=10-K&dateb=&owner=include&count=100&output=atom"
    )
    ciks = discover_ciks_for_sic(client, sic)
    discovered_at = now_utc()
    sic_index_rows = [(sic, cik, source_url, discovered_at) for cik in ciks]

    company_rows: list[tuple] = []
    fact_rows: list[tuple] = []
    matched = 0
    for cik in ciks:
        if matched >= max_companies:
            break
        submission = client.submission(cik)
        if submission is None:
            logger.warning("edgar: no submissions data for CIK %s, skipping", cik)
            continue
        company_rows.append(
            build_company_row(cik, submission, f"https://data.sec.gov/submissions/CIK{cik:010d}.json")
        )
        company_facts = client.company_facts(cik)
        if company_facts is None:
            logger.info("edgar: CIK %s has no XBRL company facts, skipping fact pull", cik)
            matched += 1
            continue
        rows = build_fact_rows(cik, company_facts)
        fact_rows.extend(rows)
        matched += 1
        logger.info("edgar: CIK %s (%s) -> %d normalized fact rows", cik, submission.get("name"), len(rows))

    return sic_index_rows, company_rows, fact_rows

"""Live integration tests against the real SEC EDGAR API (no mocking), per
this team's own precedent (`cross-cloud-spend-trace/collectors/*/tests/`).
No API key or .env is required for these — EDGAR's XBRL APIs need only a
compliant User-Agent, which `market_sizing_common.config.sec_user_agent`
supplies a real default for — so unlike the BLS/Census tests, these never
skip: SEC EDGAR is this collector's one dependency-free, always-runnable
verification surface.
"""
from __future__ import annotations

import pytest

from edgar_collector.client import EdgarClient
from edgar_collector.collect import (
    build_company_row,
    build_fact_rows,
    collect_sic_universe,
    discover_ciks_for_sic,
)

APPLE_CIK = 320193  # a stable, well-known real filer for spot-checking exact values


@pytest.fixture(scope="module")
def client():
    return EdgarClient()


def test_company_facts_returns_live_structured_data(client):
    facts = client.company_facts(APPLE_CIK)
    assert facts is not None
    assert facts["cik"] == APPLE_CIK
    assert "us-gaap" in facts["facts"]


def test_submission_returns_live_company_metadata(client):
    submission = client.submission(APPLE_CIK)
    assert submission is not None
    assert submission["name"] == "Apple Inc."
    assert submission["sic"] == "3571"
    assert submission["sicDescription"]


def test_discover_ciks_for_real_sic_code_returns_real_companies(client):
    # SIC 7372 = Prepackaged Software — a real, populous SIC code guaranteed
    # to return real filers, not a synthetic/edge-case code.
    ciks = discover_ciks_for_sic(client, "7372")
    assert isinstance(ciks, list)
    assert len(ciks) > 5
    assert all(isinstance(c, int) and c > 0 for c in ciks)


def test_tag_normalization_resolves_real_apple_revenue_history(client):
    """End-to-end proof the normalization engine works against real,
    messy live data: Apple's own filing history crosses the ASC 606 tag
    transition (Revenues -> RevenueFromContractWithCustomerExcludingAssessedTax
    around FY2018), so a correct resolution must span both tags without a
    gap and land plausible dollar magnitudes."""
    facts = client.company_facts(APPLE_CIK)
    rows = build_fact_rows(APPLE_CIK, facts)
    revenue_rows = [r for r in rows if r[1] == "revenue" and r[6] is True]  # canonical_concept, is_resolved_primary
    assert len(revenue_rows) >= 10, "expected a decade+ of resolved annual revenue for Apple"

    # The real, live proof of multi-hop normalization: Apple's actual filing
    # history spans THREE different tags for the same "revenue" concept —
    # SalesRevenueNet (pre-2016) -> Revenues (FY2016 transition year) ->
    # RevenueFromContractWithCustomerExcludingAssessedTax (ASC 606, FY2017+)
    # — confirmed by inspecting the real resolved rows while building this
    # test. A resolver that only checked one tag would silently lose most of
    # this company's history.
    tags_used = {r[2] for r in revenue_rows}  # xbrl_tag
    assert {"SalesRevenueNet", "RevenueFromContractWithCustomerExcludingAssessedTax"}.issubset(tags_used), (
        f"expected the normalization to span Apple's real tag switchover; got tags: {tags_used}"
    )

    values = sorted(r[11] for r in revenue_rows)  # VALUE column
    # Apple's real annual revenue across its full companyfacts history
    # (FY2007 ~$24B growing to FY2025 ~$416B) — a wide but real range, not a
    # narrow recent-years-only assumption.
    assert all(20_000_000_000 < v < 450_000_000_000 for v in values)


def test_tag_normalization_resolves_real_balance_sheet_concepts(client):
    facts = client.company_facts(APPLE_CIK)
    rows = build_fact_rows(APPLE_CIK, facts)
    assets_rows = [r for r in rows if r[1] == "total_assets" and r[6] is True]
    assert len(assets_rows) >= 10
    assert all(30_000_000_000 < r[11] < 800_000_000_000 for r in assets_rows)


def test_build_company_row_shape(client):
    submission = client.submission(APPLE_CIK)
    row = build_company_row(APPLE_CIK, submission, "https://data.sec.gov/submissions/CIK0000320193.json")
    assert row[0] == APPLE_CIK
    assert row[1] == "Apple Inc."
    assert row[2] == "3571"


def test_collect_sic_universe_end_to_end_small_real_run(client):
    """A small, bounded real run of the full collection pass (discover ->
    enrich -> normalize) against a real SIC code — the same shape Phase 3's
    Snowflake load consumes, without actually writing to Snowflake (that's
    covered separately, gated on real Snowflake credentials being present)."""
    sic_index_rows, company_rows, fact_rows = collect_sic_universe(client, "7372", max_companies=3)
    assert len(sic_index_rows) > 5
    assert len(company_rows) == 3
    assert len(fact_rows) > 0
    # Every fact row must reference one of the 3 enriched companies.
    enriched_ciks = {row[0] for row in company_rows}
    assert all(row[0] in enriched_ciks for row in fact_rows)

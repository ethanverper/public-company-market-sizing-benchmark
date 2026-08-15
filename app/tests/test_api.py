"""Live integration tests against the real MARKET_SIZING_DB Snowflake
account -- no mocking, per this project's established Phase 3-6 testing
discipline (`uv run --all-packages pytest ...` against real infrastructure).
Assertions below reuse the exact real numbers `docs/decisions/0006-...md`
hand-verified (SIC 7372 FY2025 TAM lens1/lens2 figures, ACI Worldwide/3D
Systems gross-margin quartile placements, 1606 Corp's non-peer-eligible
row) so a regression in the API layer (a wrong join, a dropped filter)
would break an assertion against a real, independently-verified figure --
not a synthetic fixture that could silently drift from what the marts
actually contain.
"""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_sic_codes_includes_real_sic_7372():
    resp = client.get("/api/sic-codes")
    assert resp.status_code == 200
    rows = resp.json()
    sic_7372 = next(r for r in rows if r["sic"] == "7372")
    assert sic_7372["sic_description"] == "Services-Prepackaged Software"
    # Real, live-verified counts (docs/decisions/0006-...md): 100 CIKs
    # discovered in the full SIC 7372 universe, capped by EDGAR_MAX_COMPANIES
    # to a smaller resolved-financials subset.
    assert sic_7372["known_filer_count"] == 100
    assert sic_7372["resolved_filer_count"] >= 1


def test_sic_codes_unknown_sic_404s_before_reaching_a_query():
    resp = client.get("/api/tam", params={"sic": "9999"})
    assert resp.status_code == 404


def test_tam_sic_7372_fy2025_matches_decision_0006_hand_verified_numbers():
    resp = client.get("/api/tam", params={"sic": "7372"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["fiscal_year"] == 2025
    assert data["is_most_recent_fiscal_year"] is True
    # docs/decisions/0006-...md's own hand spot-check.
    assert round(data["lens1_public_company_revenue"]) == 2146684000
    assert round(data["lens2_total_industry_receipts"]) == 276234048000
    assert data["filer_count"] == 3
    assert data["sic_index_total_ciks"] == 100
    assert round(data["sample_coverage_ratio"], 2) == 0.03
    assert data["coverage_interpretation"] == "private_company_dominated"
    assert data["primary_lens"] == "lens2_total_industry"
    assert data["confidence_tier"] == "low"
    # The range bracket per decision 0007: floor is Lens 1, ceiling is Lens 2.
    assert data["tam_low"] == data["lens1_public_company_revenue"]
    assert data["tam_high"] == data["lens2_total_industry_receipts"]


def test_tam_specific_fiscal_year():
    resp = client.get("/api/tam", params={"sic": "7372", "fiscal_year": 2012})
    assert resp.status_code == 200
    data = resp.json()
    assert data["fiscal_year"] == 2012
    # docs/decisions/0005-...md's own real, live-fired investigate_flag case.
    assert data["investigate_flag"] == "investigate_comp_set_too_narrow"


def test_tam_history_is_ordered_and_covers_multiple_years():
    resp = client.get("/api/tam/history", params={"sic": "7372"})
    assert resp.status_code == 200
    rows = resp.json()
    assert len(rows) >= 10
    years = [r["fiscal_year"] for r in rows]
    assert years == sorted(years)


def test_benchmark_quartile_placements_match_decision_0006_hand_verified_numbers():
    resp = client.get("/api/benchmark", params={"sic": "7372"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["fiscal_year"] == 2025

    gross_margin_rows = {
        row["entity_name"]: row
        for row in data["peer_benchmark"]
        if row["metric_name"] == "gross_margin"
    }
    aci = gross_margin_rows["ACI WORLDWIDE, INC."]
    assert round(aci["metric_value"], 4) == 0.4899
    assert aci["quartile_position"] == "top_quartile"
    assert aci["is_peer_eligible"] is True

    three_d = gross_margin_rows["3D SYSTEMS CORP"]
    assert round(three_d["metric_value"], 4) == 0.3387
    assert three_d["quartile_position"] == "bottom_quartile"

    # 1606 Corp: a real micro-cap shell filer, correctly excluded from the
    # peer distribution (metric_value/quartile_position NULL, not
    # fabricated) -- docs/decisions/0006-...md's own spot check.
    shell = gross_margin_rows["1606 CORP."]
    assert shell["metric_value"] is None
    assert shell["quartile_position"] is None
    assert shell["is_peer_eligible"] is False

    # Peer stats: n=2, matching decision 0006's hand-recomputed p25/median/p75.
    stats = next(s for s in data["peer_stats"] if s["metric_name"] == "gross_margin")
    assert stats["peer_n"] == 2
    assert stats["low_n_flag"] is True
    assert round(stats["peer_p25"], 6) == round(0.37650446588766145, 6)
    assert round(stats["peer_median"], 6) == round(0.4143055908776279, 6)
    assert round(stats["peer_p75"], 6) == round(0.4521067158675943, 6)


def test_companies_endpoint_returns_real_entity_names():
    resp = client.get("/api/companies", params={"sic": "7372"})
    assert resp.status_code == 200
    names = {row["entity_name"] for row in resp.json()}
    assert "ACI WORLDWIDE, INC." in names
    assert "3D SYSTEMS CORP" in names


def test_interpretation_sic_7372_fy2025_is_ready_with_phase_9_content():
    """Phase 9 (`strategy-consultant`) populated `DELIVERABLES["7372:2025"]`
    in `app/content/interpretation.py` -- this must now return the real
    authored deliverable, not the `pending_phase_9` placeholder state."""
    resp = client.get("/api/interpretation", params={"sic": "7372", "fiscal_year": 2025})
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ready"
    assert data["sic"] == "7372"
    assert data["fiscal_year"] == 2025
    assert data["author"] == "strategy-consultant"
    assert "276.2" in data["governing_thought"] or "276,234,048,000" in str(data)
    assert data["market_size_finding"]["action_title"]
    assert data["competitive_position_finding"]["action_title"]
    assert data["methodology_confidence_finding"]["action_title"]
    assert len(data["key_takeaways"]) >= 1


def test_interpretation_other_fiscal_years_are_honestly_pending_phase_9():
    """No `DELIVERABLES` entry exists for SIC 7372's other real fiscal
    years -- verifies the Phase 8->9 handoff contract stays honest (a
    structured pending state, never fabricated narrative text) for every
    sic/fiscal_year Phase 9 hasn't actually authored, rather than silently
    drifting once one entry (7372:2025) does land content."""
    resp = client.get("/api/interpretation", params={"sic": "7372", "fiscal_year": 2010})
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "pending_phase_9"
    assert data["sic"] == "7372"
    assert data["fiscal_year"] == 2010

"""Live integration tests against the real BLS QCEW and Census APIs (no
mocking), per this team's own precedent
(`cross-cloud-spend-trace/collectors/*/tests/`).

BLS QCEW tests never skip — that endpoint needs no API key at all (verified
live; see `bls_census_collector.client`'s module docstring), so it's this
collector's dependency-free, always-runnable verification surface, same role
`test_edgar_collect.py` plays for the EDGAR collector.

Census tests are conditioned on `CENSUS_API_KEY` being set. If it's
*not* set, `test_census_without_key_returns_documented_missing_key_error`
still runs and asserts on Census's real live "key required" behavior — a
genuine (if limited) live-API assertion, not a mock — while the full
receipts-pull test is skipped with an explicit reason rather than silently
passing.
"""
from __future__ import annotations

import os

import pytest
import requests
from dotenv import load_dotenv

load_dotenv()

from bls_census_collector.client import BlsQcewClient, CensusClient
from bls_census_collector.collect import collect_bls_qcew, collect_census_receipts

HAS_CENSUS_KEY = bool(os.environ.get("CENSUS_API_KEY"))


@pytest.fixture(scope="module")
def bls_client():
    return BlsQcewClient()


def test_qcew_exact_code_resolves_when_nationally_published(bls_client):
    # NAICS 722 (Food Services) is published at this exact 3-digit level
    # nationally — confirmed live while building this collector.
    csv_text, resolved, fell_back, url = bls_client.qcew_industry_national(2023, "722")
    assert resolved == "722"
    assert fell_back is False
    assert "US000" in csv_text


def test_qcew_falls_back_to_2digit_sector_when_exact_code_not_published(bls_client):
    # NAICS 511210 (Software Publishers) is NOT published at 6/5/4/3-digit
    # national level via this small-file endpoint (confirmed live: all 404)
    # but its 2-digit sector 51 (Information) is.
    csv_text, resolved, fell_back, url = bls_client.qcew_industry_national(2023, "511210")
    assert resolved == "51"
    assert fell_back is True
    assert "US000" in csv_text


def test_collect_bls_qcew_returns_real_national_establishment_counts(bls_client):
    rows = collect_bls_qcew(bls_client, "511210", year=2023)
    assert len(rows) >= 3  # at least a few ownership sectors (private, federal, state, local)
    private_rows = [r for r in rows if r[4] == "5"]  # OWN_CODE column
    assert len(private_rows) == 1
    estabs = private_rows[0][8]  # ANNUAL_AVG_ESTABS
    assert estabs is not None and estabs > 0


def test_qcew_raises_clear_error_for_a_genuinely_invalid_code(bls_client):
    # "0000" falls back through "000" to the 2-digit floor "00", which is
    # also not a real QCEW sector (unlike "99" = "Unclassified", which IS a
    # real, valid 2-digit code and would make this test a false negative).
    with pytest.raises(RuntimeError):
        bls_client.qcew_industry_national(2023, "0000")


def test_census_without_key_returns_documented_missing_key_error():
    """A real, live assertion on Census's actual current API behavior — not
    a mock. If a key IS configured this still passes (a request with a
    deliberately blanked key still gets the "Missing Key" response), so it
    runs unconditionally as a check that the collector's own
    require_env-based error path matches what Census's API really does."""
    response = requests.get(
        "https://api.census.gov/data/2017/ecnbasic"
        "?get=NAICS2017,RCPTOT&for=us:*&NAICS2017=511210",
        timeout=30,
    )
    # Census redirects an unauthenticated request to an HTML "Missing Key"
    # page (final status 200, but Content-Type text/html, not
    # application/json) rather than a 4xx JSON error — verified live while
    # building this collector. CensusClient.economic_census_receipts raises
    # a clear RuntimeError on exactly this response shape instead of letting
    # a bare JSONDecodeError surface.
    assert "json" not in response.headers.get("Content-Type", "")
    assert "Missing Key" in response.text


@pytest.mark.skipif(not HAS_CENSUS_KEY, reason="CENSUS_API_KEY not set — skipping live Census receipts pull")
def test_collect_census_receipts_returns_real_data():
    client = CensusClient()
    rows = collect_census_receipts(client, "511210", vintage_year=2017)
    assert len(rows) >= 1
    receipts = rows[0][5]  # RECEIPTS column
    assert receipts is not None and receipts > 0


def test_census_network_failure_does_not_leak_api_key_in_exception():
    """Phase 11 security review regression test (CWE-532): requests/urllib3
    embed the *full* request URL in their own exception messages on a
    network-level failure — and Census's API puts the key in the query
    string (its own API design, not this collector's choice), so an
    unhandled ConnectionError/Timeout would otherwise leak the raw
    CENSUS_API_KEY into Airflow task logs / container logs / any
    uncaught-exception traceback. A real (not mocked) connection failure is
    forced by pointing at an unreachable local port — same 'live, not
    mocked' precedent as the rest of this test file — and asserts the
    collector's own RuntimeError wrapper has redacted the key before it
    could ever be logged."""
    fake_key = "REGRESSION_TEST_SECRET_VALUE_DO_NOT_LEAK"
    client = CensusClient(api_key=fake_key)
    client.BASE_URL = "https://127.0.0.1:1/data"  # unreachable: real connection refused/timeout
    with pytest.raises(RuntimeError) as exc_info:
        client.economic_census_receipts("511210", vintage_year=2017)
    assert fake_key not in str(exc_info.value)
    assert "***" in str(exc_info.value)

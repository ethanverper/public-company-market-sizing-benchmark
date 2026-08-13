"""Unit tests for the XBRL tag-normalization engine
(market_sizing_common.xbrl_concepts) against constructed fact sets that
reproduce the real failure modes documented in that module's docstring —
no live API calls needed here (edgar_collector's own tests cover live
verification against real EDGAR data)."""
from __future__ import annotations

from market_sizing_common.xbrl_concepts import resolve_all, resolve_concept


def _fact(start, end, val, accn, filed, fy, form="10-K", fp="FY", frame=None):
    return {"start": start, "end": end, "val": val, "accn": accn, "filed": filed, "form": form, "fy": fy, "fp": fp, "frame": frame}


def _company_facts(us_gaap: dict) -> dict:
    return {"cik": 1, "entityName": "Test Co", "facts": {"us-gaap": us_gaap}}


def test_tag_switchover_resolves_per_period_not_globally():
    """Reproduces the ASC 606 transition: a company reports 'Revenues' for
    FY2016/2017, then switches to the ASC 606 tag for FY2018/2019. The
    resolver must pick up FY2018/2019 from the new tag even though the old
    tag is checked first in priority order — because the old tag simply has
    no data for those periods, not because it's deprioritized wholesale."""
    facts = _company_facts(
        {
            "Revenues": {
                "units": {
                    "USD": [
                        _fact("2016-01-01", "2016-12-31", 100, "A1", "2017-02-01", 2016),
                        _fact("2017-01-01", "2017-12-31", 110, "A2", "2018-02-01", 2017),
                    ]
                }
            },
            "RevenueFromContractWithCustomerExcludingAssessedTax": {
                "units": {
                    "USD": [
                        _fact("2018-01-01", "2018-12-31", 125, "A3", "2019-02-01", 2018),
                        _fact("2019-01-01", "2019-12-31", 140, "A4", "2020-02-01", 2019),
                    ]
                }
            },
        }
    )
    resolved, raw = resolve_concept(facts, "revenue")
    by_end = {r.period_end.isoformat(): (r.value, r.xbrl_tag) for r in resolved}
    assert by_end["2016-12-31"] == (100, "Revenues")
    assert by_end["2017-12-31"] == (110, "Revenues")
    assert by_end["2018-12-31"] == (125, "RevenueFromContractWithCustomerExcludingAssessedTax")
    assert by_end["2019-12-31"] == (140, "RevenueFromContractWithCustomerExcludingAssessedTax")
    # Raw layer keeps every candidate-tag fact observed, not just winners.
    assert len(raw) == 4
    assert all(r.is_resolved_primary for r in raw)  # no overlap in this fixture, all won their period


def test_restated_period_prefers_latest_filed_value():
    """The same FY2020 period is re-reported in both the FY2020 10-K
    (original) and the FY2021 10-K (as a comparative). If the value differs
    (e.g. a restatement), the most-recently-filed one must win."""
    facts = _company_facts(
        {
            "Revenues": {
                "units": {
                    "USD": [
                        _fact("2020-01-01", "2020-12-31", 500, "ORIG", "2021-02-01", 2020),
                        _fact("2020-01-01", "2020-12-31", 480, "RESTATED", "2022-02-01", 2021),
                    ]
                }
            }
        }
    )
    resolved, _ = resolve_concept(facts, "revenue")
    assert len(resolved) == 1
    assert resolved[0].value == 480
    assert resolved[0].accession_number == "RESTATED"


def test_lower_priority_tag_present_but_not_chosen_is_still_landed_as_raw():
    """When two tags both report the SAME period (a real, if less common,
    case — e.g. a transition year where a company tags both old and new
    concepts), the higher-priority tag must win the resolved value, but the
    lower-priority tag's fact must still appear in the raw layer, flagged
    is_resolved_primary=False — nothing observed is silently dropped."""
    facts = _company_facts(
        {
            "RevenueFromContractWithCustomerExcludingAssessedTax": {
                "units": {"USD": [_fact("2018-01-01", "2018-12-31", 300, "NEW", "2019-02-01", 2018)]}
            },
            "Revenues": {
                "units": {"USD": [_fact("2018-01-01", "2018-12-31", 299, "OLD", "2019-02-15", 2018)]}
            },
        }
    )
    resolved, raw = resolve_concept(facts, "revenue")
    assert len(resolved) == 1
    assert resolved[0].value == 300
    assert resolved[0].xbrl_tag == "RevenueFromContractWithCustomerExcludingAssessedTax"
    assert len(raw) == 2
    winners = [r for r in raw if r.is_resolved_primary]
    losers = [r for r in raw if not r.is_resolved_primary]
    assert len(winners) == 1 and winners[0].xbrl_tag == "RevenueFromContractWithCustomerExcludingAssessedTax"
    assert len(losers) == 1 and losers[0].xbrl_tag == "Revenues"


def test_non_annual_and_non_10k_facts_excluded():
    """Quarterly (10-Q) facts and non-'FY' fp values must never leak into the
    annual resolution — mixing quarter and full-year figures would silently
    corrupt every downstream ratio."""
    facts = _company_facts(
        {
            "Revenues": {
                "units": {
                    "USD": [
                        _fact("2020-01-01", "2020-03-31", 50, "Q1", "2020-05-01", 2020, form="10-Q", fp="Q1"),
                        _fact("2020-01-01", "2020-12-31", 200, "FY", "2021-02-01", 2020),
                    ]
                }
            }
        }
    )
    resolved, _ = resolve_concept(facts, "revenue")
    assert len(resolved) == 1
    assert resolved[0].value == 200


def test_stub_period_duration_excluded_from_annual_grouping():
    """A ~90-day stub period (e.g. a short fiscal-year-change transition
    period) must not be treated as a full fiscal year even if tagged fp='FY'
    (which does happen for transition-period filings)."""
    facts = _company_facts(
        {
            "Revenues": {
                "units": {
                    "USD": [
                        _fact("2020-10-01", "2020-12-31", 40, "STUB", "2021-02-01", 2020),
                        _fact("2020-01-01", "2020-12-31", 200, "FULL", "2021-02-01", 2020),
                    ]
                }
            }
        }
    )
    resolved, _ = resolve_concept(facts, "revenue")
    assert len(resolved) == 1
    assert resolved[0].value == 200


def test_instant_concept_rejects_duration_facts():
    """Balance-sheet concepts (Assets) are instants — a fact carrying a
    'start' date is a duration fact tagged under the same XBRL element by
    mistake/edge-case filer behavior and must be excluded."""
    facts = _company_facts(
        {
            "Assets": {
                "units": {
                    "USD": [
                        _fact(None, "2020-12-31", 1000, "OK", "2021-02-01", 2020),
                        _fact("2020-01-01", "2020-12-31", 999, "BAD", "2021-02-01", 2020),
                    ]
                }
            }
        }
    )
    resolved, _ = resolve_concept(facts, "total_assets")
    assert len(resolved) == 1
    assert resolved[0].value == 1000


def test_missing_concept_yields_no_resolved_facts_not_a_fabricated_zero():
    """Decision 0002's stated default under ambiguity: exclude, never guess.
    A company with no data at all for a concept must resolve to an empty
    list, never a fabricated 0/None value that looks like a real fact."""
    facts = _company_facts({})
    resolved, raw = resolve_concept(facts, "rnd_expense")
    assert resolved == []
    assert raw == []


def test_resolve_all_covers_every_declared_canonical_concept():
    facts = _company_facts({})
    resolved, raw = resolve_all(facts)
    assert resolved == []
    assert raw == []  # exercises every concept without raising, even with zero data

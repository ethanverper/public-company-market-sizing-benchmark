"""XBRL tag normalization: the "genuinely hard problem" flagged in
docs/decisions/0001 and 0002 and the roadmap's own RAID (Phase 5 risk note).

## The problem

Companies do not report the same line item under the same XBRL taxonomy tag,
consistently, year to year or company to company:

- A company reports `us-gaap:Revenues` through FY2017, then switches to
  `us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax` from FY2018
  onward (the ASC 606 revenue-recognition standard transition) — same real-world
  line item, two different tags, *within one company's own filing history*.
- Two companies in the same industry might report the identical concept under
  different tags in the *same* fiscal year — one still using the legacy
  `SalesRevenueNet` tag, another already on the ASC 606 tag.
- A concept like "total debt" has no single canonical XBRL tag at all; it is
  assembled from `LongTermDebtNoncurrent` + `DebtCurrent` (or their several
  variants), and which variant a given filer uses is itself inconsistent.

A naive "just look up `us-gaap:Revenues`" collector would silently produce
`None`/zero for every company that has already migrated to the ASC 606 tag —
which, for real EDGAR filers post-2018, is most of them. That would not be a
minor data-quality issue; it would make the TAM aggregate (decision 0002,
section 2, Lens 1) wrong for a large fraction of the matched universe without
any visible error.

## The approach implemented here

For each canonical financial concept this project actually needs (bounded to
decision 0002's named market-sizing + four-category benchmarking fields — not
"every possible XBRL concept," per the roadmap's own scope discipline), this
module declares an ordered list of candidate XBRL tags, from most-preferred
(the modern/most-specific tag) to least-preferred (older/looser tags). At
resolution time (`resolve_concept`) the algorithm:

1. Groups every fact for every candidate tag by its **true fiscal period**
   (`(start, end)` for duration concepts like revenue; `end` alone for instant
   concepts like total assets) — not by the SEC-assigned `fy` field, which
   labels the *filing's* fiscal year, not the *period's*. The same historical
   period (e.g. FY2021) shows up under a *different* `fy` value in the FY2022
   10-K's comparative column than in the FY2023 10-K's two-year-back
   comparative column — trusting `fy` directly would silently create duplicate
   or misattributed periods. Grouping by the actual `(start, end)` dates is
   the correct period identity.
2. Within each period, if the same tag was reported more than once across
   multiple filings (routine — every 10-K re-reports the prior year's
   comparative figures), keeps only the value from the most-recently-*filed*
   accession — i.e. the latest-known/restated figure, not the first-ever
   reported one.
3. Walks the candidate-tag list in priority order and fills in each fiscal
   period's value from the **first tag that has data for that specific
   period** — this is what correctly handles a company switching tags
   mid-history: FY2017 might resolve from `Revenues` while FY2019 resolves
   from `RevenueFromContractWithCustomerExcludingAssessedTax` for the *same
   company*, because the fallback is applied per-period, not once globally
   per company.
4. Records, per resolved period, which tag/priority rank actually won — landed
   alongside the value (see `edgar_collector.collect`) so the normalization
   decision is auditable downstream, not hidden inside opaque ETL logic.

## A known, documented limitation: segment revenue is not retrievable here

Decision 0002's Lens 1 revenue-source hierarchy asks for segment-level revenue
first, falling back to total-company revenue only when no segment breakout
exists. Empirically verified against real EDGAR data while building this
collector (see docs/decisions/0003-...md for the check): SEC's `companyfacts`
JSON API returns only entity-wide, non-dimensionally-qualified facts — segment-
axis-tagged values (e.g. `us-gaap:Revenues` sliced by
`us-gaap:StatementBusinessSegmentsAxis`) are stripped out of this API tier
entirely and are only present in the full XBRL instance document per filing.
Confirmed by inspecting Apple's `RevenueFromContractWithCustomerExcludingAssessedTax`
facts: every `(start, end)` period has exactly one entity-total value (repeated
verbatim across the filings that re-report it as a comparative), never
multiple segment-sliced values for the same period.

This collector therefore lands **entity-total revenue only** (the
`revenue` canonical concept below), and does not attempt to fabricate segment
data it cannot see. This is a real, disclosed scope boundary for Phase 3 — not
a silent gap — flagged explicitly for Phase 5/6 to decide whether full
instance-document parsing (a materially larger build) is worth doing for
segment-level precision, or whether entity-total revenue with the documented
"total-company revenue" fallback tier (decision 0002 tier 2) is accepted as
the practical Lens 1 basis for v1.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime

# --- Concept kind: whether a canonical concept is a duration (income
# statement, "for the year ended") fact or an instant (balance sheet,
# "as of") fact. Determines whether we group by (start, end) or by end alone.
DURATION = "duration"
INSTANT = "instant"

# Canonical concept -> (kind, ordered candidate XBRL tags, most-preferred first).
# Bounded to exactly what decision 0002 names: the Lens 1 revenue figure, and
# the four benchmarking categories (Growth & Scale; Profitability Waterfall;
# Cost & Investment Intensity; Capital Efficiency & Balance-Sheet Health).
CANONICAL_CONCEPTS: dict[str, tuple[str, list[str]]] = {
    # --- Lens 1 TAM input / Category A (Growth & Scale) ---
    "revenue": (
        DURATION,
        [
            "RevenueFromContractWithCustomerExcludingAssessedTax",  # ASC 606, most filers post-2018
            "RevenueFromContractWithCustomerIncludingAssessedTax",
            "Revenues",  # pre-ASC-606 / legacy generic tag
            "SalesRevenueNet",
            "SalesRevenueGoodsNet",
            "SalesRevenueServicesNet",
        ],
    ),
    # --- Category B (Profitability Waterfall): Revenue -> COGS -> Gross Profit -> Opex -> Operating -> Net ---
    "cost_of_revenue": (
        DURATION,
        [
            "CostOfGoodsAndServicesSold",
            "CostOfRevenue",
            "CostOfGoodsSold",
            "CostOfServices",
        ],
    ),
    "gross_profit": (
        DURATION,
        [
            "GrossProfit",
        ],
    ),
    "operating_income": (
        DURATION,
        [
            "OperatingIncomeLoss",
        ],
    ),
    "net_income": (
        DURATION,
        [
            "NetIncomeLoss",
            "ProfitLoss",
            "NetIncomeLossAvailableToCommonStockholdersBasic",
        ],
    ),
    # --- Category C (Cost & Investment Intensity): the drivers behind B ---
    "sga_expense": (
        DURATION,
        [
            "SellingGeneralAndAdministrativeExpense",
            "GeneralAndAdministrativeExpense",
        ],
    ),
    "rnd_expense": (
        DURATION,
        [
            "ResearchAndDevelopmentExpense",
            "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost",
        ],
    ),
    # --- Category D (Capital Efficiency & Balance-Sheet Health) ---
    "total_assets": (
        INSTANT,
        [
            "Assets",
        ],
    ),
    "stockholders_equity": (
        INSTANT,
        [
            "StockholdersEquity",
            "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
        ],
    ),
    # Total debt has no single canonical XBRL tag — it is assembled from a
    # current + noncurrent piece, each with its own inconsistent tagging, so
    # each piece is normalized independently rather than forcing a single
    # "total_debt" resolution that would hide which pieces were actually found.
    "long_term_debt": (
        INSTANT,
        [
            "LongTermDebtNoncurrent",
            "LongTermDebt",
        ],
    ),
    "current_debt": (
        INSTANT,
        [
            "DebtCurrent",
            "LongTermDebtCurrent",
            "ShortTermBorrowings",
        ],
    ),
    # Supporting context for capital intensity (not one of decision 0002's
    # named ratios directly, but the standard EBITDA-proxy add-back and useful
    # lineage for Phase 6 to have landed rather than re-derive later).
    "depreciation_amortization": (
        DURATION,
        [
            "DepreciationDepletionAndAmortization",
            "DepreciationAmortizationAndAccretionNet",
            "DepreciationAndAmortization",
        ],
    ),
}

ANNUAL_FORMS = {"10-K", "10-K/A"}
MIN_DURATION_DAYS = 350  # excludes stub/partial periods from "annual" grouping
MAX_DURATION_DAYS = 380


@dataclass(frozen=True)
class ResolvedFact:
    canonical_concept: str
    xbrl_tag: str
    resolution_rank: int  # 1 = most-preferred tag in the candidate list that had data
    period_start: date | None
    period_end: date
    value: float
    accession_number: str
    filed_date: date
    fiscal_year_label: int | None
    fiscal_period_label: str | None
    frame: str | None


@dataclass(frozen=True)
class RawFact:
    """Every fact considered, whether or not it "won" the fallback resolution
    for its period — landed so nothing observed is silently dropped (see
    `edgar_collector.collect`)."""
    canonical_concept: str
    xbrl_tag: str
    candidate_rank: int
    period_start: date | None
    period_end: date
    value: float
    accession_number: str
    filed_date: date
    form: str
    fiscal_year_label: int | None
    fiscal_period_label: str | None
    frame: str | None
    is_resolved_primary: bool


def _parse_date(s: str | None) -> date | None:
    if not s:
        return None
    return datetime.strptime(s, "%Y-%m-%d").date()


def _is_annual_duration(start: date | None, end: date) -> bool:
    if start is None:
        return False
    days = (end - start).days
    return MIN_DURATION_DAYS <= days <= MAX_DURATION_DAYS


def _iter_candidate_facts(
    company_facts: dict, taxonomy: str, tag: str, kind: str, unit: str = "USD"
):
    """Yields raw (start, end, val, accn, filed, form, fy, fp, frame) tuples
    for one XBRL tag, filtered to annual 10-K facts of the right shape (a
    proper full-year duration for income-statement concepts, or an instant
    for balance-sheet concepts)."""
    tag_node = company_facts.get("facts", {}).get(taxonomy, {}).get(tag)
    if not tag_node:
        return
    for u in tag_node.get("units", {}).get(unit, []):
        form = u.get("form")
        if form not in ANNUAL_FORMS:
            continue
        if u.get("fp") != "FY":
            continue
        end = _parse_date(u.get("end"))
        start = _parse_date(u.get("start"))
        if end is None:
            continue
        if kind == DURATION:
            if not _is_annual_duration(start, end):
                continue
        else:  # INSTANT
            if start is not None:
                continue
        val = u.get("val")
        if val is None:
            continue
        filed = _parse_date(u.get("filed"))
        if filed is None:
            continue
        yield {
            "start": start,
            "end": end,
            "val": float(val),
            "accn": u.get("accn"),
            "filed": filed,
            "form": form,
            "fy": u.get("fy"),
            "fp": u.get("fp"),
            "frame": u.get("frame"),
        }


def _latest_per_period(facts: list[dict]) -> dict[tuple, dict]:
    """Collapses repeated re-reporting of the same period across multiple
    filings (every 10-K re-states the prior year's comparative figures) down
    to the most-recently-*filed* value per true (start, end) period —
    step 2 of the algorithm described in this module's docstring."""
    by_period: dict[tuple, dict] = {}
    for f in facts:
        key = (f["start"], f["end"])
        existing = by_period.get(key)
        if existing is None or f["filed"] > existing["filed"]:
            by_period[key] = f
    return by_period


def resolve_concept(
    company_facts: dict, canonical_concept: str, taxonomy: str = "us-gaap"
) -> tuple[list[ResolvedFact], list[RawFact]]:
    """Resolves one canonical concept (e.g. "revenue") against a company's
    full `companyfacts` JSON, applying the per-period tag fallback described
    in this module's docstring.

    Returns (resolved, raw): `resolved` has exactly one entry per true fiscal
    period (the winning tag/value for that period); `raw` has one entry per
    (tag, period) pair actually observed across every candidate tag, each
    flagged `is_resolved_primary` — nothing considered is silently discarded.
    """
    if canonical_concept not in CANONICAL_CONCEPTS:
        raise ValueError(f"Unknown canonical concept: {canonical_concept}")
    kind, candidate_tags = CANONICAL_CONCEPTS[canonical_concept]

    per_tag_by_period: list[dict[tuple, dict]] = []
    for tag in candidate_tags:
        facts = list(_iter_candidate_facts(company_facts, taxonomy, tag, kind))
        per_tag_by_period.append(_latest_per_period(facts))

    # Union of every period seen across all candidate tags, so we can walk
    # tag priority order per period (step 3).
    all_periods: set[tuple] = set()
    for d in per_tag_by_period:
        all_periods.update(d.keys())

    resolved: list[ResolvedFact] = []
    raw: list[RawFact] = []

    for period in sorted(all_periods, key=lambda p: p[1]):  # sort by end date
        winner_rank: int | None = None
        for rank, tag in enumerate(candidate_tags, start=1):
            period_map = per_tag_by_period[rank - 1]
            f = period_map.get(period)
            if f is None:
                continue
            is_primary = winner_rank is None
            if is_primary:
                winner_rank = rank
            raw.append(
                RawFact(
                    canonical_concept=canonical_concept,
                    xbrl_tag=tag,
                    candidate_rank=rank,
                    period_start=f["start"],
                    period_end=f["end"],
                    value=f["val"],
                    accession_number=f["accn"],
                    filed_date=f["filed"],
                    form=f["form"],
                    fiscal_year_label=f["fy"],
                    fiscal_period_label=f["fp"],
                    frame=f["frame"],
                    is_resolved_primary=is_primary,
                )
            )
            if is_primary:
                resolved.append(
                    ResolvedFact(
                        canonical_concept=canonical_concept,
                        xbrl_tag=tag,
                        resolution_rank=rank,
                        period_start=f["start"],
                        period_end=f["end"],
                        value=f["val"],
                        accession_number=f["accn"],
                        filed_date=f["filed"],
                        fiscal_year_label=f["fy"],
                        fiscal_period_label=f["fp"],
                        frame=f["frame"],
                    )
                )

    return resolved, raw


def resolve_all(company_facts: dict) -> tuple[list[ResolvedFact], list[RawFact]]:
    """Resolves every canonical concept this project needs for one company.
    Concepts with no data at all for this filer simply contribute nothing
    (an honest under-count, per decision 0002's stated "exclude rather than
    guess" default — never a silent fabricated value)."""
    all_resolved: list[ResolvedFact] = []
    all_raw: list[RawFact] = []
    for concept in CANONICAL_CONCEPTS:
        resolved, raw = resolve_concept(company_facts, concept)
        all_resolved.extend(resolved)
        all_raw.extend(raw)
    return all_resolved, all_raw

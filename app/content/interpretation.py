"""Phase 9 handoff point -- rule 9a's "Interpretation & Key Takeaways"
content, and the actual MBB-style deliverable (SCR governing thought +
three action-titled sections) `docs/decisions/0002-...md` section 4 specs.

**Ownership**: per `docs/roadmap.md`'s Phase 9 entry and
`docs/decisions/0007-...md` section 9's explicit ownership note, this
content is authored by `strategy-consultant`, not `business-intelligence`
(this phase). Phase 8 (this phase) builds only the route/component shell
and this typed registry for Phase 9 to populate -- no placeholder
interpretive prose is written here, per this project's own task boundary.

**The mechanism Phase 9 uses**: add an entry to `DELIVERABLES` below, keyed
by `f"{sic}:{fiscal_year}"` (matching the real, computed `mart_tam_estimate`
row it narrates -- every claim inside a `Deliverable` must trace to a real
number from `app/data/queries.py`'s output for that exact sic/fiscal_year,
per decision 0002's "nothing invented" rule). `GET /api/interpretation`
(`app/api/routes.py`) looks up this dict; if no entry exists for the
requested sic/fiscal_year, the endpoint returns a structured
`pending_phase_9` response (not a 404 and not fabricated text) and the
frontend (`InterpretationSection`) renders an explicit "pending Phase 9"
empty state using the same SCR-shaped layout Phase 9's real content will
eventually fill, so the visual slot already exists.

No entries exist yet -- SIC 7372 FY2025's real numbers are queryable via
`GET /api/tam` and `GET /api/benchmark` today; the narrative interpretation
of those numbers is Phase 9's work, not yet done.
"""
from __future__ import annotations

from pydantic import BaseModel


class ActionTitledFinding(BaseModel):
    action_title: str  # states the actual pattern found, per decision 0002 section 4
    body: list[str]  # decomposed per rule 15 (Lead + Bullets), not a paragraph block


class Deliverable(BaseModel):
    sic: str
    fiscal_year: int
    situation: str
    question: str
    governing_thought: str
    market_size_finding: ActionTitledFinding
    competitive_position_finding: ActionTitledFinding
    methodology_confidence_finding: ActionTitledFinding
    key_takeaways: list[str]
    author: str = "strategy-consultant"


# Phase 9 populates this dict. See module docstring for the mechanism.
#
# Every number below traces to a real, already-computed figure hand-verified
# in docs/decisions/0002-...md (structure spec), 0003-...md, 0005-...md,
# 0006-...md (the TAM/quartile numbers), 0007-...md, and 0008-...md (the
# same figures the live API/frontend already serve and test), plus
# app/tests/test_api.py and frontend/src/lib/format.test.ts -- nothing here
# was invented to fill a template gap. Full standalone version, including
# the five-section MECE appendix, lives at
# docs/deliverables/sic-7372-market-sizing-benchmark.md.
DELIVERABLES: dict[str, Deliverable] = {
    "7372:2025": Deliverable(
        sic="7372",
        fiscal_year=2025,
        situation=(
            "Services-Prepackaged Software (SIC 7372, crosswalked to NAICS "
            "511210 \"Software Publishing\") comprises 100 SEC-registered "
            "filers in this pipeline's live EDGAR discovery pass, of which "
            "3 have resolved FY2025 financials -- a bounded verification-run "
            "sample (EDGAR_MAX_COMPANIES=25), not a full-universe pull -- "
            "benchmarked against Census's 2017-vintage NAICS 511210 "
            "industry-receipts baseline of $276.2B."
        ),
        question=(
            "How large is this market, and which of the public players "
            "resolved in this sample are structurally positioned ahead of "
            "peers?"
        ),
        governing_thought=(
            "SIC 7372 is a $276.2 billion industry by Census's own measure, "
            "of which SEC-registered public disclosure evidences only $2.1 "
            "billion (0.8%) -- a private-company-dominated market by "
            "construction, not a data gap -- and the one real peer "
            "comparison this sample supports splits sharply: ACI Worldwide "
            "is a scaled, top-quartile-margin, double-digit-growth "
            "incumbent, while 3D Systems is smaller and bottom-quartile, so "
            "the public slice of this industry is not one representative "
            "peer group but two structurally different businesses sharing "
            "a 4-digit SIC code."
        ),
        market_size_finding=ActionTitledFinding(
            action_title=(
                "SIC 7372 is a $276.2B industry per Census -- but public "
                "filers with resolved FY2025 financials account for just "
                "0.8% of it"
            ),
            body=[
                "Government data anchors the market at $276,234,048,000 "
                "(Census Economic Census, NAICS 511210, 2017 vintage) -- "
                "the total-industry baseline, public and private combined.",
                "Public-company aggregate (Lens 1): $2,146,684,000 across "
                "the 3 SEC filers resolved with FY2025 revenue -- ACI "
                "Worldwide, 3D Systems, and 1606 Corp.",
                "Public Market Coverage ratio (Lens 1 / Lens 2): ~0.78% -- "
                "well inside the <30% band, so this industry is classified "
                "private_company_dominated and the headline leads with the "
                "$276.2B government total, not the thinner public-filer "
                "subset, per this project's own coverage-band routing rule.",
                "TAM range: [ $2.1B — $276.2B ] -- a floor (public "
                "disclosures evidence at least this much activity) to a "
                "ceiling (the government's own measured total). Not a "
                "statistical confidence interval, and not averaged into a "
                "false midpoint.",
                "A second, distinct ratio drives confidence rather than "
                "market size: only 3 of the 100 known SIC 7372 filers this "
                "pipeline has discovered were actually resolved (3% "
                "sample_coverage_ratio) -- filer-universe completeness, not "
                "the same thing as the 0.78% revenue-coverage figure above.",
            ],
        ),
        competitive_position_finding=ActionTitledFinding(
            action_title=(
                "The two peer-eligible public filers split sharply on "
                "gross margin: ACI Worldwide top-quartile, 3D Systems "
                "bottom-quartile"
            ),
            body=[
                "Only 2 of the 3 resolved filers meet the peer-set "
                "eligibility bar (revenue floor, filing freshness) -- ACI "
                "Worldwide and 3D Systems. 1606 Corp, a real micro-cap "
                "shell filer, is shown for context but structurally "
                "excluded from the peer distribution, never given a "
                "fabricated placement.",
                "ACI Worldwide (FY2025): $1,759,782,000 revenue, +10.38% "
                "YoY growth, 48.99% gross margin (top_quartile), 18.75% "
                "operating margin, 12.88% net margin, 0.567x asset "
                "turnover, 0.538x debt-to-equity -- a scaled, profitable "
                "incumbent.",
                "3D Systems (FY2025): 33.87% gross margin (bottom_quartile) "
                "-- down from its own FY2024 gross margin of 37.3% -- "
                "consistent with the margin compression (-63.0% operating "
                "margin) it reported in FY2024.",
                "Peer statistics (gross margin, FY2025): p25 = 37.65%, "
                "median = 41.43%, p75 = 45.21%, computed from an n=2 peer "
                "group. Every fiscal year of SIC 7372's real data "
                "(2008-2025) carries a peer_n of 1-2 -- this is a specific "
                "two-company comparison, not a placement within a deep "
                "industry distribution.",
                "The comp set spans a real quality gap, not just a "
                "statistical spread: a scaled, growing, double-digit-"
                "margin incumbent and a smaller, margin-challenged peer are "
                "genuinely different competitive stories sharing one SIC "
                "code -- worth investigating further, not a call to act on "
                "either company's securities.",
            ],
        ),
        methodology_confidence_finding=ActionTitledFinding(
            action_title=(
                "This estimate is directional, not audit-grade: a "
                "3-of-100-filer sample and 1-2-company peer groups drive a "
                "low confidence tier across the board"
            ),
            body=[
                "confidence_tier = low for FY2025, and for every fiscal "
                "year of SIC 7372's real live data (2008-2025) -- the "
                "honest, intended output of the tier rule on this "
                "project's current sample, not a bug.",
                "Sample coverage: EDGAR_MAX_COMPANIES=25 caps this "
                "pipeline's per-run pull to a bounded verification sample. "
                "Of the 100 CIKs discovered for SIC 7372, only 3 resolved "
                "FY2025 revenue -- a 3% sample_coverage_ratio, well under "
                "the 90% bar a \"high\" tier requires.",
                "Peer-group depth: gross-margin peer statistics rest on "
                "n=2, below this project's own \"n<5 is noisy\" bar -- "
                "quartile placements are mechanically correct (hand-"
                "verified to 6 decimal places) but reflect one specific "
                "two-company comparison, not a deep industry distribution.",
                "No segment-level revenue is available in this pipeline's "
                "current data (pct_segment_sourced = 0.0 for every fiscal "
                "year, a disclosed gap) -- TAM Lens 1 uses total-company "
                "revenue for all three resolved filers.",
                "Scope, by design: TAM only, no SAM/SOM; no valuation "
                "multiples; private-company share of the industry is "
                "structurally invisible to this methodology by "
                "construction, not an oversight.",
            ],
        ),
        key_takeaways=[
            "Read the $276.2B Census figure as the market, not the $2.1B "
            "public-filer subset -- SEC disclosure captures well under 1% "
            "of total industry receipts here, a structural fact about this "
            "industry, not a data-collection shortfall.",
            "Confidence is low across every metric in this deliverable, "
            "for a stated, auditable reason (a 3-of-100-filer sample and "
            "1-2-company peer groups) -- not a flaw in the underlying "
            "arithmetic, which was independently re-derived and verified "
            "to 6 decimal places.",
            "Of the two peer-eligible filers, ACI Worldwide is a scaled, "
            "profitable, top-quartile-margin incumbent; 3D Systems is "
            "smaller and bottom-quartile on gross margin -- worth "
            "investigating further as two structurally different "
            "businesses, not treating as one representative industry-wide "
            "read.",
            "This is decision-support analysis for a generic industry-code "
            "query -- never a recommendation to acquire, invest in, or "
            "avoid any company or security named above.",
        ],
    ),
}


def get_deliverable(sic: str, fiscal_year: int) -> Deliverable | None:
    return DELIVERABLES.get(f"{sic}:{fiscal_year}")

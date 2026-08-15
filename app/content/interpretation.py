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
DELIVERABLES: dict[str, Deliverable] = {}


def get_deliverable(sic: str, fiscal_year: int) -> Deliverable | None:
    return DELIVERABLES.get(f"{sic}:{fiscal_year}")

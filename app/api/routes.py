"""The JSON contract. Every route below reads Phases 5-6's already-computed
Snowflake marts (`app/data/queries.py`) -- no dbt run, no re-derived
arithmetic. `sic` is validated against the real, live-discovered SIC
universe (`stg_edgar__sic_index`, rule 2's constrained-input source) before
it can reach a query -- an unrecognized code 404s here, defense in depth on
top of the frontend's own combobox-only input.
"""
from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter, HTTPException, Query

from app.api import schemas
from app.content.interpretation import get_deliverable
from app.data import queries

router = APIRouter(prefix="/api")


@lru_cache(maxsize=1)
def _known_sic_codes() -> tuple[str, ...]:
    """Cached for the process lifetime -- same disclosed consequence as
    `cross-cloud-spend-trace/app/data/loader.py`: if the collector/dbt
    pipeline is re-run against a new SIC code, this process needs a restart
    to see it. Acceptable for this project's real update cadence (a manual
    Airflow-triggered pipeline re-run, not a live system)."""
    return tuple(row["sic"] for row in queries.list_sic_codes())


def _validate_sic(sic: str) -> str:
    if sic not in _known_sic_codes():
        raise HTTPException(
            status_code=404,
            detail=(
                f"SIC {sic!r} is not in the known EDGAR SIC universe "
                "(stg_edgar__sic_index) this pipeline has discovered. "
                "See GET /api/sic-codes for the real, currently-supported list."
            ),
        )
    return sic


def _resolve_fiscal_year(sic: str, fiscal_year: int | None) -> int:
    if fiscal_year is not None:
        return fiscal_year
    resolved = queries.resolve_latest_fiscal_year(sic)
    if resolved is None:
        raise HTTPException(status_code=404, detail=f"No mart_tam_estimate data for SIC {sic!r}.")
    return resolved


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/sic-codes", response_model=list[schemas.SicCodeOption])
def sic_codes():
    """The real, constrained SIC universe for the Inputs combobox (rule 2).
    Source, cited (rule 7): SEC EDGAR's browse-edgar SIC index, discovered
    live by this project's own collector (`stg_edgar__sic_index`) -- not an
    exhaustive list of every SIC code that exists, only the ones this
    pipeline has actually pulled a filer universe for."""
    rows = queries.list_sic_codes()
    for r in rows:
        for k in ("first_discovered_at", "last_discovered_at"):
            if r.get(k) is not None:
                r[k] = str(r[k])
    return rows


@router.get("/tam", response_model=schemas.TamEstimate)
def tam(sic: str = Query(...), fiscal_year: int | None = Query(None)):
    sic = _validate_sic(sic)
    row = queries.get_tam_estimate(sic, fiscal_year)
    if row is None:
        raise HTTPException(status_code=404, detail=f"No mart_tam_estimate row for SIC {sic!r}, fiscal_year={fiscal_year}.")
    return row


@router.get("/tam/history", response_model=list[schemas.TamEstimate])
def tam_history(sic: str = Query(...)):
    sic = _validate_sic(sic)
    return queries.get_tam_history(sic)


@router.get("/benchmark", response_model=schemas.BenchmarkResponse)
def benchmark(sic: str = Query(...), fiscal_year: int | None = Query(None)):
    sic = _validate_sic(sic)
    resolved_fy = _resolve_fiscal_year(sic, fiscal_year)
    return {
        "sic": sic,
        "fiscal_year": resolved_fy,
        "companies": queries.get_company_financials(sic, resolved_fy),
        "peer_benchmark": queries.get_peer_benchmark(sic, resolved_fy),
        "peer_stats": queries.get_peer_benchmark_stats(sic, resolved_fy),
    }


@router.get("/companies", response_model=list[schemas.CompanyMeta])
def companies(sic: str = Query(...)):
    sic = _validate_sic(sic)
    return queries.get_companies(sic)


@router.get("/interpretation")
def interpretation(sic: str = Query(...), fiscal_year: int | None = Query(None)):
    """Phase 9 (`strategy-consultant`) handoff -- see
    `app/content/interpretation.py`'s module docstring for the exact
    mechanism. Returns the real authored deliverable once Phase 9 populates
    it; until then, a structured `pending_phase_9` response the frontend
    renders as an explicit, honestly-labeled empty state."""
    sic = _validate_sic(sic)
    resolved_fy = _resolve_fiscal_year(sic, fiscal_year)
    deliverable = get_deliverable(sic, resolved_fy)
    if deliverable is None:
        return {
            "status": "pending_phase_9",
            "sic": sic,
            "fiscal_year": resolved_fy,
            "note": (
                "This section is authored by strategy-consultant in Phase 9 "
                "of the project roadmap, once Phase 8's benchmarking output "
                "(this API) is real -- see docs/roadmap.md Phase 9 and "
                "app/content/interpretation.py."
            ),
        }
    return {"status": "ready", **deliverable.model_dump()}

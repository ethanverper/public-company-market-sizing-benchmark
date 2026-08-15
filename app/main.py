"""public-company-market-sizing-benchmark API -- Phase 8 pure JSON API.

Serves Phases 5-6's already-computed dbt marts (`MARKET_SIZING_DB.MARTS.*`)
as JSON to the React dashboard (`frontend/`). Architecture decision (reading
already-materialized marts via plain SELECTs, never re-running dbt per
request) is logged in
`docs/decisions/0008-phase8-dashboard-api-and-frontend-architecture.md` and
`app/data/snowflake_client.py`'s own docstring -- same "don't recompute per
request" discipline `cross-cloud-spend-trace/docs/decisions/0006-...md`
established, adapted to this project's real architecture (a live Snowflake
read, not a cached Parquet file).

In production this process also serves the built frontend's static assets
(`frontend/dist/`) directly via StaticFiles, so the whole app is one
deployable service -- same pattern `cross-cloud-spend-trace/app/main.py`
and `factor-attribution-lens/app/main.py` both already established. In
development the frontend runs its own Vite dev server and proxies `/api/*`
here instead.
"""
from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.responses import FileResponse

from app.api.routes import router as api_router

app = FastAPI(
    title="public-company-market-sizing-benchmark API",
    description="Real TAM range and competitive-benchmarking data, computed from SEC EDGAR/XBRL and BLS/Census via Phases 5-6's dbt marts, as a pure JSON API.",
    version="0.1.0",
)

# Dev-only convenience: the Vite dev server (localhost:5173) calls this API
# directly. Production serves the frontend from this same origin (below),
# so CORS is a no-op there.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


_FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if _FRONTEND_DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=_FRONTEND_DIST / "assets"), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str) -> FileResponse:
        """SPA fallback: any path not already matched above (no API route,
        no `/assets/*` file) serves `index.html` so client-side routes
        resolve on a hard refresh or a deep link too, not just in-app
        navigation."""
        candidate = _FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_FRONTEND_DIST / "index.html")

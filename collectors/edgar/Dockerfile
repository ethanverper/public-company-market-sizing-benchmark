# SEC EDGAR/XBRL collector — one-shot batch job, not a long-running server:
# `docker compose run --rm edgar-collector` executes one collection pass and
# exits. Multi-stage, uv-managed, workspace-aware — structural pattern
# mirrored from cross-cloud-spend-trace/collectors/aws/Dockerfile (this
# team's established reference for a Dockerized collector), adapted for this
# project's own workspace members and its Snowflake-sink (not local-Parquet)
# raw store — see docs/decisions/0003-phase3-collector-architecture-and-xbrl-normalization.md.
FROM ghcr.io/astral-sh/uv:python3.11-bookworm-slim
WORKDIR /workspace

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Workspace + member manifests first (own layer, cached across source-only
# changes). uv needs every declared workspace member's pyproject.toml present
# to resolve the workspace, even though only one package is synced.
COPY pyproject.toml uv.lock ./
COPY collectors/common/pyproject.toml collectors/common/pyproject.toml
COPY collectors/edgar/pyproject.toml collectors/edgar/pyproject.toml
COPY collectors/bls_census/pyproject.toml collectors/bls_census/pyproject.toml
RUN uv sync --frozen --no-dev --package market-sizing-edgar-collector

# sql/ is read at runtime by market_sizing_common.snowflake_io.ensure_schema()
# to apply the raw-schema DDL idempotently — must be present in the image at
# the same relative path resolution expects (see snowflake_io._SCHEMA_SQL_PATH).
COPY sql sql

# Actual source, last (changes here shouldn't invalidate the dependency layer).
COPY collectors/common/src collectors/common/src
COPY collectors/edgar/src collectors/edgar/src

ENTRYPOINT ["uv", "run", "--frozen", "--no-dev", "--package", "market-sizing-edgar-collector", "python", "-m", "edgar_collector"]

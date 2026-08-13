# BLS/Census collector — one-shot batch job, not a long-running server:
# `docker compose run --rm bls-census-collector` executes one collection
# pass and exits. Structural pattern mirrored from
# cross-cloud-spend-trace/collectors/aws/Dockerfile, adapted for this
# project's workspace members and Snowflake-sink raw store — see
# docs/decisions/0003-phase3-collector-architecture-and-xbrl-normalization.md.
FROM ghcr.io/astral-sh/uv:python3.11-bookworm-slim
WORKDIR /workspace

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

COPY pyproject.toml uv.lock ./
COPY collectors/common/pyproject.toml collectors/common/pyproject.toml
COPY collectors/edgar/pyproject.toml collectors/edgar/pyproject.toml
COPY collectors/bls_census/pyproject.toml collectors/bls_census/pyproject.toml
RUN uv sync --frozen --no-dev --package market-sizing-bls-census-collector

COPY sql sql

COPY collectors/common/src collectors/common/src
COPY collectors/bls_census/src collectors/bls_census/src

ENTRYPOINT ["uv", "run", "--frozen", "--no-dev", "--package", "market-sizing-bls-census-collector", "python", "-m", "bls_census_collector"]

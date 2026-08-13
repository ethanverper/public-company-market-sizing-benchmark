"""Environment-variable loading shared by both collectors.

Same discipline as `cross-cloud-spend-trace/collectors/common/src/.../config.py`:
credentials never live in code or in git. Each collector reads them from process
environment variables, populated either by a local, gitignored `.env` file (via
`python-dotenv`, for local/dev runs) or by Docker Compose's `environment:` block at
container start. `require_env` raises on a missing *required* variable rather than
letting a collector silently run unauthenticated or land data with no destination;
`optional_env` is for values that degrade gracefully (e.g. BLS/Census API keys, which
raise the caller's request rate limit but are not required for every endpoint this
project uses — see the BLS QCEW note in `bls_census_collector.client`).
"""
from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()


def require_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(
            f"Missing required environment variable: {name}. "
            "Set it in your local .env file (see .env.example) or in the "
            "environment the collector's container is started with."
        )
    return value


def optional_env(name: str) -> str | None:
    value = os.environ.get(name)
    return value if value else None


def sec_user_agent() -> str:
    """SEC's fair-access policy requires a compliant `User-Agent`: a real,
    identifying app name plus a real contact email — not a placeholder. See
    https://www.sec.gov/os/webmaster-faq#developers. Configurable via
    SEC_EDGAR_USER_AGENT so Ethan's real contact info never has to be hardcoded
    into source; a reasonable identifying default is provided so the collector
    still runs (and stays SEC-compliant) if the env var isn't set."""
    return os.environ.get(
        "SEC_EDGAR_USER_AGENT",
        "public-company-market-sizing-benchmark ethan_enrique_01@hotmail.com",
    )

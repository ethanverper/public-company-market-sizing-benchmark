# public-company-market-sizing-benchmark

Point the tool at an industry code and get a defensible, first-pass
market-sizing estimate (TAM, built from public-company segment revenue
cross-checked against BLS/Census industry data) plus a competitive
benchmarking table across the public comp set — reconstructing the
CapIQ/PitchBook market-sizing-and-comps workflow from free public data,
delivered as an MBB-style answer-first deliverable.

See [`docs/roadmap.md`](docs/roadmap.md) for the full phased plan and
[`docs/decisions/`](docs/decisions) for the project's architecture and
methodology decisions. Phases 1-2 (infrastructure + MECE question framing)
are done; Phase 3 (this repo's current content) built the two Dockerized
collectors described below.

## Phase 3: collectors

Two collectors land raw, tag-normalized data into Snowflake's
`MARKET_SIZING_DB.RAW` schema:

- **`collectors/edgar`** — SEC EDGAR/XBRL company-facts + frames API. No API
  key needed, only a compliant `User-Agent` header. Discovers a SIC-code
  company universe, pulls each filer's XBRL facts, and runs a real tag
  normalization engine (`collectors/common/.../xbrl_concepts.py`) to resolve
  the same real-world line item across the different taxonomy tags companies
  actually report it under, year to year and company to company.
- **`collectors/bls_census`** — BLS QCEW (establishment counts, no key
  required) + Census Economic Census (industry receipts, requires
  `CENSUS_API_KEY`) — the top-down government baseline side of the project's
  two-lens TAM methodology.

Full design rationale, including the XBRL normalization algorithm and two
real data-availability gaps discovered while building this (SEC's
companyfacts API not exposing segment-level revenue; BLS QCEW's small-file
endpoint not publishing every NAICS code nationally), is in
[`docs/decisions/0003-phase3-collector-architecture-and-xbrl-normalization.md`](docs/decisions/0003-phase3-collector-architecture-and-xbrl-normalization.md).

### Running locally

```bash
cp .env.example .env   # fill in real Snowflake + Census credentials
uv sync --all-packages
uv run --package market-sizing-edgar-collector python -m edgar_collector
uv run --package market-sizing-bls-census-collector python -m bls_census_collector
```

### Running via Docker

```bash
docker compose run --rm edgar-collector
docker compose run --rm bls-census-collector
```

### Tests

Live integration tests against the real EDGAR/BLS/Census APIs, per this
team's precedent of preferring live tests over heavy mocking:

```bash
uv run --all-packages pytest collectors/ -v
```

EDGAR and BLS QCEW tests need no credentials at all. Census's full pull test
is skipped (not failed) if `CENSUS_API_KEY` isn't set.

# 0003. Phase 3 collector architecture and XBRL tag normalization

Date: 2026-08-13
Status: accepted (partial — see Consequences for the one unverified piece)

## Context

Per `docs/roadmap.md`'s Phase 3 and decision 0002's field-level spec, this
phase builds two Dockerized collectors — SEC EDGAR/XBRL and BLS/Census — that
land raw data into `MARKET_SIZING_DB` (Phase 1's dedicated Snowflake
database). Two things needed resolving beyond "call the APIs and write
Python": (1) the actual landing-schema shape in Snowflake, since this project
is a Snowflake *sink* — a different raw-store pattern than
`cross-cloud-spend-trace`'s local-Parquet collectors, which this project's
Dockerfiles otherwise mirror structurally; and (2) a real implementation of
XBRL tag normalization, the hard problem both decision 0001 and 0002 flag by
name rather than a naive single-tag lookup.

## Decision

### 1. Snowflake raw schema shape

One schema, `MARKET_SIZING_DB.RAW`, with five tables (full DDL:
`sql/001_raw_schema.sql`, applied idempotently at collector startup by
`market_sizing_common.snowflake_io.ensure_schema()`):

- `EDGAR_COMPANIES` — company dimension (CIK, name, SIC, fiscal year end).
- `SEC_SIC_INDEX` — the raw SIC→CIK discovery list, kept separate from the
  enriched `EDGAR_COMPANIES` so a partial enrichment failure doesn't hide
  what was actually discovered.
- `EDGAR_XBRL_FACTS` — long-form, tag-normalized XBRL facts. One row per
  (CIK, canonical concept, candidate XBRL tag, fiscal period) **actually
  observed**, flagged `IS_RESOLVED_PRIMARY` / `RESOLUTION_RANK` — see section
  2 below. This is the one real design choice worth flagging: rather than
  landing only the resolved "winning" value (hiding the normalization
  decision inside opaque ETL code) or splitting into two tables (a raw-facts
  table plus a separate resolved-facts table), a single table carries both,
  with the audit trail as extra columns on every row. Simpler to build
  correctly in Phase 3's timeframe than a two-table design, and Phase 5's dbt
  marts can trivially filter `WHERE IS_RESOLVED_PRIMARY = TRUE` for their
  normalized input while the full lineage stays queryable underneath.
- `BLS_QCEW_INDUSTRY` — BLS establishment-count/wage data, with
  `REQUESTED_INDUSTRY_CODE` vs. `RESOLVED_INDUSTRY_CODE` +
  `RESOLUTION_FELL_BACK` columns for the same "don't silently substitute"
  discipline (see section 3).
- `CENSUS_INDUSTRY_RECEIPTS` — Census Economic Census receipts/establishment
  data (decision 0002 Lens 2's primary receipts source).

Landing philosophy: as close to raw as practical while still applying the one
transformation that has to happen at collection time to be meaningful (tag
normalization) — not a fully "raw = untouched bytes" layer, and not a
pre-aggregated mart either. That's Phase 5's job, reading this schema as its
input.

### 2. XBRL tag normalization — the real approach, not a naive lookup

Implemented in `collectors/common/src/market_sizing_common/xbrl_concepts.py`
(full rationale in that module's docstring; summarized here for the decision
record). The core problem, confirmed against real EDGAR data while building
this collector: Apple's own company-facts history spans **three different
XBRL tags for "revenue"** across 2007-2025 — `SalesRevenueNet` (through
FY2015) → `Revenues` (FY2016 transition year) →
`RevenueFromContractWithCustomerExcludingAssessedTax` (FY2017+, the ASC 606
revenue-recognition standard). A naive single-tag lookup on any one of these
would silently produce no data for most of that company's real filing
history — not a minor gap.

The algorithm (bounded to exactly the 12 canonical concepts decision 0002
names: revenue, cost of revenue, gross profit, operating income, net income,
SG&A, R&D, total assets, stockholders' equity, current/long-term debt,
depreciation & amortization — never "every possible XBRL concept"):

1. For each canonical concept, an ordered list of candidate XBRL tags
   (most-preferred/modern first).
2. Group every candidate tag's facts by their **true fiscal period**
   (`(start, end)` dates), not SEC's `fy` field — which labels the *filing's*
   fiscal year, not the *period's*, and the same historical period shows up
   under a different `fy` value in each subsequent filing's comparative
   column. Trusting `fy` directly would misattribute periods.
3. Within a period, keep only the most-recently-*filed* value (handles
   routine restatement/re-reporting across filings).
4. Walk the candidate-tag list in priority order and fill in each period from
   the first tag that has data for **that specific period** — applied
   per-period, not once globally per company, which is what correctly
   handles a company switching tags mid-history.
5. Land every fact actually observed (not just the winner), flagged
   `IS_RESOLVED_PRIMARY`/`RESOLUTION_RANK` — nothing silently dropped.

Live-verified: `collectors/edgar/tests/test_edgar_collect.py::test_tag_normalization_resolves_real_apple_revenue_history`
asserts the resolver actually spans Apple's real `SalesRevenueNet` →
`RevenueFromContractWithCustomerExcludingAssessedTax` switchover and produces
plausible dollar magnitudes for all 19 resolved fiscal years — run against
the live `data.sec.gov` API, not a fixture.

**A known, disclosed limitation this design does not solve**: decision
0002's Lens 1 revenue hierarchy asks for segment-level revenue before falling
back to total-company revenue. Verified empirically while building this
collector (inspecting Apple's real facts for duplicate-period, differing-value
entries that would indicate dimensional/segment data — none found; every
period has exactly one entity-total value, repeated verbatim across
re-reporting filings): SEC's `companyfacts` JSON API returns only
entity-wide, non-dimensionally-qualified facts. Segment-axis-tagged values
exist only in the full XBRL instance document per filing, which this
collector does not parse. **Phase 3 therefore lands entity-total revenue
only** — a real, disclosed scope boundary (decision 0002's tier-2 fallback),
not a silent gap, flagged here for Phase 5/6 to decide whether full
instance-document parsing is worth the materially larger build for
segment-level precision.

### 3. A second, distinct data-availability gap: BLS QCEW's small-file endpoint

Also discovered by direct live testing (not documentation): BLS's key-free
QCEW small-file API (`data.bls.gov/cew/data/api/{year}/a/industry/{code}.csv`)
does not publish every valid NAICS industry code at the national level —
`511210`, `5112`, and `511` all 404 for real, current years, while the
2-digit sector `51` (and unrelated codes at 3-6 digit granularity, like `722`
and `6221`) resolve fine. This is disclosure-driven small-file publication,
not a predictable digit-count rule. `BlsQcewClient.qcew_industry_national`
walks the requested code down one digit at a time to the always-published
2-digit sector floor, recording both the requested and resolved code plus
whether a fallback occurred (`RESOLUTION_FELL_BACK` in the landed row) — the
same "disclose the substitution, never hide it" discipline as the XBRL
normalization above, applied to a different real gap in a different data
source.

### 4. Census requires a key for every endpoint this project uses

Verified live (not assumed): every Census dataset this project needs (`cbp`,
`ecnbasic`) redirects an unauthenticated request to an HTML "Missing Key"
page (final HTTP 200, `Content-Type: text/html`, not a 4xx JSON error) —
`CensusClient.economic_census_receipts` checks the response `Content-Type`
explicitly and raises a clear `RuntimeError` rather than letting a bare
`JSONDecodeError` surface from deep inside JSON parsing. `ecnbasic`
(Economic Census US Basic Data, vintages 2012/2017/2022) is the dataset used
for `RCPTOT` (total receipts) — decision 0002 Lens 2's actual named receipts
figure, confirmed present via that dataset's live `variables.json` (which,
unlike its data endpoint, needs no key).

## Consequences

Both collectors are real, live-tested against their real APIs (EDGAR: full
suite, no key needed at all; BLS QCEW: full suite, no key needed; Census:
one live test of the real "missing key" behavior, full data-pull test gated
`skipif` on `CENSUS_API_KEY` being set).

**Update, same day**: Ethan supplied a real `.env` (real Snowflake
credentials + `CENSUS_API_KEY`), and both collectors' `main.run()` were
re-run for real end-to-end — live SEC EDGAR/BLS/Census APIs *and* the real
`MARKET_SIZING_DB` Snowflake account — with results confirmed by an
independent read-back query, not just the collectors' own log output. Real
row counts landed: 100 (`RAW.SEC_SIC_INDEX`), 25 (`RAW.EDGAR_COMPANIES`), 809
(`RAW.EDGAR_XBRL_FACTS`), 4 (`RAW.BLS_QCEW_INDUSTRY`), 1
(`RAW.CENSUS_INDUSTRY_RECEIPTS`). This run caught a real bug the
collection-logic-only tests never exercised: `ensure_schema()`'s naive
split-on-`;` DDL parser broke on a semicolon inside an ordinary prose
comment (`-- comma-joined; a company can have >1`), silently corrupting the
`EDGAR_COMPANIES` `CREATE TABLE` into two statements — the second one
starting mid-sentence (`a company can have >1...`) — which failed against
the real Snowflake account with `SQL compilation error: syntax error ...
unexpected 'a'`. Fixed by stripping `--` line comments before splitting on
`;` (now `market_sizing_common.snowflake_io.parse_ddl_statements`, unit
tested directly in `collectors/common/tests/test_snowflake_io.py` including
a test that parses the real `sql/001_raw_schema.sql` file and asserts the
exact expected statement count). A concrete illustration of why this
project's "live tests over mocking" precedent matters: a fixture-based mock
of `ensure_schema()` would never have caught this, since the bug was in how
real SQL text was parsed against a real server's real parser, not in any
Python logic a mock would have exercised.

Docker image builds remain unverified — no reachable Docker daemon in the
sandbox this was built in (Docker Desktop not present under a discoverable
name; `colima start` fails on a Rosetta/lima architecture mismatch on this
machine). The Dockerfiles `COPY` the exact source that was live-tested via
`uv run` outside Docker, so the underlying collector logic is proven; only
the container build step itself is unverified, left for Ethan to confirm
locally.

Also carried forward as open items for Phase 5/6, not silently resolved
here: segment-level revenue is out of Phase 3's reach (section 2); BLS QCEW
national industry-code coverage is coarser than the requested granularity for
some NAICS families (section 3); the SIC↔NAICS crosswalk decision 0002 names
for reconciling EDGAR's SIC-coded universe against BLS/Census's NAICS-coded
baseline is still Phase 5's job, not built here — Phase 3 lands both sides
under their native classification systems (SIC for EDGAR, NAICS for
BLS/Census) without attempting the crosswalk itself.

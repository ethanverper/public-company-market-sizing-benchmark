# 0011. Phase 11 security review: credential handling, EDGAR fair-access, and the Snowflake reuse blast-radius question

Date: 2026-08-15
Status: accepted

## Context

Phase 11 (`cyber-security`), per `docs/roadmap.md`, reviews every credential
class this project touches (BLS/Census API keys, SEC EDGAR `User-Agent`
compliance, Airflow's own credential/connection storage) plus the one
open security question decision 0001 explicitly deferred to this phase:
whether Phase 1's Snowflake-account-reuse call (`MARKET_SIZING_DB`/
`MARKET_SIZING_READER`/`MARKET_SIZING_SVC`, sharing the underlying account
and `SPEND_LENS_WH` warehouse with `cross-cloud-spend-trace`, instead of a
fresh account) actually holds the isolation it was designed to have —
**verified against the account's real, currently-applied grants, not
re-read from a setup script** (no such script exists in this repo; Phase
1 was a human-only, no-code phase per the roadmap, so "actually applied"
here means live `SHOW GRANTS`/negative-permission probes against the real
account, run once, with results recorded below).

**Method**: read every credential-touching module (`market_sizing_common
.config`/`.snowflake_io`, `edgar_collector.client`, `bls_census_collector
.client`, `app/data/snowflake_client.py`), `docker-compose.yml`, both
Dockerfiles, both Airflow DAGs, `docs/decisions/0001-...md` and
`0004-...md`; ran `git log --all -p` over this project's full commit
history (11 commits) grepped for credential-shaped assignments and any
trace of `.env` ever being tracked; connected to the real
`MARKET_SIZING_DB` Snowflake account as `MARKET_SIZING_SVC`/
`MARKET_SIZING_READER` (the project's own real, already-configured `.env`)
and ran `SHOW GRANTS TO ROLE MARKET_SIZING_READER`, `SHOW GRANTS OF ROLE
MARKET_SIZING_READER`, `SHOW DATABASES`, `SHOW GRANTS TO ROLE PUBLIC`, and
four direct negative-permission probes (below) — none of which return or
require a credential value, per this review's own operational constraint
(never `cat`/print `.env`, never run a command whose output resolves a raw
secret value; a prior sibling-project incident where `docker compose
config` printed live credentials was explicitly avoided by never running
Compose's interpolating commands and instead reading `docker-compose.yml`
structurally).

## Finding 1 — the Snowflake blast-radius question, answered: genuinely isolated, confirmed live

**This is the headline result of this phase, not a routine line item** — decision
0001 named this as a real, unresolved risk (also logged in the roadmap's own
RAID), so it gets reported first regardless of severity ranking.

`SHOW GRANTS TO ROLE MARKET_SIZING_READER` (run live against the real
account) returns exactly:
- `USAGE` + `CREATE SCHEMA` on `MARKET_SIZING_DB` (the database)
- `USAGE` on `SPEND_LENS_WH` (the shared warehouse)
- `OWNERSHIP` on every schema/table/view under `MARKET_SIZING_DB` that the
  role itself created (`RAW`, `STAGING`, `INTERMEDIATE`, `MARTS`, `SEEDS`
  and their objects) — expected, self-scoped ownership, not a grant onto
  anything outside `MARKET_SIZING_DB`

**No grant of any kind exists on any object outside `MARKET_SIZING_DB`.**
`SHOW DATABASES` (as this role) lists exactly four databases account-wide:
`MARKET_SIZING_DB` plus three Snowflake-provisioned defaults present on
every account (`SNOWFLAKE`, `SNOWFLAKE_LEARNING_DB`, `SNOWFLAKE_SAMPLE_DATA`).
**No `cross-cloud-spend-trace`-owned database exists on this account at
all** to leak into — confirmed by reading that project's own
`collectors/snowflake/src/snowflake_collector/client.py`: it connects
directly to Snowflake's own `SNOWFLAKE.ACCOUNT_USAGE` system schema
(`IMPORTED PRIVILEGES` on the `SNOWFLAKE` database, granted to its own
`SPEND_LENS_READER` role) to read account-wide usage/billing metering —
it never lands data into a dedicated database of its own, so there is no
`SPEND_LENS_DB`-shaped object for `MARKET_SIZING_READER` to accidentally
reach.

That system-metering path is exactly the one worth testing directly, since
`SNOWFLAKE.ACCOUNT_USAGE` is account-wide by design (it would show *both*
projects' query history/warehouse usage if `MARKET_SIZING_READER` could
read it). Four live negative-permission probes, run as `MARKET_SIZING_READER`:

| Probe | Result |
|---|---|
| `SELECT ... FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY` | **Blocked** — `Schema 'SNOWFLAKE.ACCOUNT_USAGE' does not exist or not authorized` |
| `SELECT ... FROM SNOWFLAKE.ACCOUNT_USAGE.WAREHOUSE_METERING_HISTORY` | **Blocked** — same error |
| `USE ROLE ACCOUNTADMIN` (privilege-escalation attempt from this session) | **Blocked** — `Requested role 'ACCOUNTADMIN' is not assigned to the executing user` |
| `SELECT ... FROM SNOWFLAKE_SAMPLE_DATA.TPCH_SF1.NATION` | **Succeeded** — see note below |

The one probe that *succeeded* (`SNOWFLAKE_SAMPLE_DATA`) is not a finding:
`SHOW GRANTS TO ROLE PUBLIC` confirms Snowflake itself grants `USAGE`/
`SELECT` on `SNOWFLAKE_SAMPLE_DATA`'s TPC-H/TPC-DS tables to the `PUBLIC`
role at account provisioning — generic, non-sensitive sample data
Snowflake ships to every account by default, unrelated to either project's
real data, and not something `MARKET_SIZING_READER` was specifically
granted.

`SHOW GRANTS OF ROLE MARKET_SIZING_READER` confirms exactly one grantee:
the `MARKET_SIZING_SVC` user — no other user or role holds this role.

**Conclusion**: role/schema-level isolation is real, not assumed — the
account-reuse decision's stated design (`MARKET_SIZING_READER` scoped to
`MARKET_SIZING_DB` + the shared warehouse only, no `ACCOUNTADMIN`, no
access to `cross-cloud-spend-trace`'s data) matches what is actually
applied on the live account today, confirmed by direct inspection and
active negative-permission testing, not by re-reading a setup script (none
exists — Phase 1 was human-only).

**The one real coupling, confirmed and not new**: `SPEND_LENS_WH` is a
genuinely shared warehouse — both projects' compute contends for the same
resource. This is an availability/cost-contention risk (a heavy query from
one project can queue or slow the other's, and warehouse credit
consumption is shared, not separable per project), **not a data-
confidentiality risk** — nothing above shows any path from
`MARKET_SIZING_READER` to `cross-cloud-spend-trace`'s actual data.
Decision 0001 and the roadmap's own RAID already disclosed this coupling
plainly; this review confirms it's the *only* real coupling, not one of
several undisclosed ones.

**One residual, unconfirmed direction, stated plainly rather than
silently assumed**: this review confirms `MARKET_SIZING_READER` cannot
reach `cross-cloud-spend-trace`'s side. The reverse direction (whether
`cross-cloud-spend-trace`'s `SPEND_LENS_READER` role has ever been granted
access to `MARKET_SIZING_DB`) was not independently tested against that
project's own credentials — out of this review's scope (touching a
sibling project's live credentials without being asked). Inference, not
verification: no `GRANT ... TO ROLE SPEND_LENS_READER` referencing
`MARKET_SIZING_DB` appears anywhere in either project's repo (Snowflake
grants are additive/opt-in only — nothing grants access by default), and
`MARKET_SIZING_DB` didn't exist until this project's Phase 1, well after
`SPEND_LENS_READER` was scoped. Low-likelihood, not zero-likelihood;
flagged for completeness rather than treated as confirmed.

## Finding 2 — MEDIUM, fixed directly: `CENSUS_API_KEY` could leak into logs on a network-level failure (CWE-532)

**Location**: `collectors/bls_census/src/bls_census_collector/client.py`,
`CensusClient.economic_census_receipts` (before this review's fix).

**Risk**: Census's API requires the key in the request's query string (its
own API design, not this collector's choice) — `.../ecnbasic?...&key=<real
key>`. The collector already redacts the key from what gets *persisted*
(`source_url` written to Snowflake), but the actual `session.get(url,
...)` call was unguarded: `requests`/`urllib3` embed the *full* request
URL — key included — into their own exception message on any
network-level failure (timeout, connection refused, DNS failure), and
nothing in `bls_census_collector.main.run()` catches that exception before
it propagates to an uncaught traceback. Confirmed live (not theoretical):
pointing the client at an unreachable port reproduced
`ConnectTimeout: ... url: /2017/ecnbasic?...&key=SUPER_SECRET_VALUE_123 ...`
verbatim. That traceback lands in Airflow task logs / `docker compose`
container logs / any local terminal output — exactly the log-exposure
surface this phase's scope item 3 asked about. Real but bounded impact:
`CENSUS_API_KEY` is a free, no-payment Census Bureau key with no access to
sensitive data (worst case of exposure is rate-limit abuse of a free key,
not a data breach) — real vulnerability class, low-value credential.

**Fix (applied directly)**: wrapped the request in
`try/except requests.exceptions.RequestException`, re-raising a
`RuntimeError` with the key redacted from the exception's own message
(same `.replace(key, '***')` pattern already used for the persisted URL)
via `raise ... from None` so the original, unredacted exception is not
chained into the printed traceback either. Verified live: the same
unreachable-port reproduction now raises with `key=***` in the message,
key value absent. Regression test added
(`collectors/bls_census/tests/test_bls_census_collect.py::
test_census_network_failure_does_not_leak_api_key_in_exception`, forcing a
real — not mocked — connection failure against an unreachable port, per
this test file's own established "live, not mocked" precedent). Full
collector suite re-run: **25 of 25 passing** (24 pre-existing + 1 new).

## Finding 3 — LOW, fixed directly: no `.dockerignore`

**Location**: repo root (`docker-compose.yml`'s `build: context: .` for
both `edgar-collector` and `bls-census-collector`).

**Risk**: same class as `cross-cloud-spend-trace`'s own decision 0008
finding 3. Neither Dockerfile's `COPY` instructions ever reference `.env`,
`.git/`, or local run state (both explicitly whitelist only
`pyproject.toml`/`uv.lock`/`sql/`/their own `collectors/*/src`, confirmed
by reading every line of both) — **no secret has ever actually been baked
into an image layer**. But without a `.dockerignore`, the build *context*
sent to the Docker daemon on every build still includes `.env`,
`orchestration/airflow_home/simple_auth_manager_passwords.json.generated`
(a real local Airflow admin credential), full `.git/` history, and every
local venv — low-severity build-time hygiene gap, one accidental future
`COPY .` away from becoming a real image-layer leak.

**Fix (applied directly)**: added `.dockerignore` at the repo root,
excluding `.env`/`.env.*` (keeping `!.env.example`), `.git/`,
`orchestration/.venv-airflow/` + `orchestration/airflow_home/` (the
generated-credential file specifically), `transform/.venv-dbt/` +
`transform/target/`, `.venv/`, and `frontend/node_modules`/`frontend/dist`.
Verified structurally (no live Docker daemon in this sandbox — same
disclosed gap Phases 3/4 already recorded — so this was checked by reading
the file's own syntax and cross-referencing every excluded path actually
exists and is genuinely unneeded by either Dockerfile, not by a live
`docker build`).

## Finding 4 — LOW, not fixed directly, handed to `developer`: collectors run as root in their containers

**Location**: `collectors/edgar/Dockerfile`, `collectors/bls_census/Dockerfile`
— neither defines a `USER` instruction, so each one-shot batch container
runs as root (the base image's default).

**Risk**: low practical exploitability — one-shot batch jobs (not
long-running network-listening services), credentials already
least-privilege (finding 1), and (unlike `cross-cloud-spend-trace`'s
version of this same finding) this project's `docker-compose.yml` has no
bind-mounted host volume for either service, so there's no host-filesystem
permission interaction to worry about either. Still real, avoidable
blast-radius surface if a dependency compromise ever achieved code
execution inside a container (CWE-250).

**Why not fixed directly**: no reachable Docker daemon in this sandbox
(`docker info` fails — same disclosed gap Phases 3/4 already recorded, and
the same reason `cross-cloud-spend-trace`'s own equivalent finding wasn't
fixed directly either). Adding `RUN useradd -m collector` + `USER
collector` to both Dockerfiles is simple in principle, but shipping it
unverified against a real `docker compose build && docker compose run`
risks a real build break Ethan would hit locally with no way for this
review to catch it first. Recommending `developer` add it and verify on
Ethan's own machine (same disposition as `cross-cloud-spend-trace`'s
decision 0008 finding 4) — does not block this phase.

## Verified clean — no finding

- **BLS/Census API key handling** (scope item 1): `BLS_API_KEY` is
  genuinely unused by any code path today (`BlsQcewClient` takes no API
  key at all — confirmed by reading the full class; the QCEW small-file
  endpoint it calls needs none, verified live per its own module
  docstring) — `.env.example` correctly documents it as optional/future.
  `CENSUS_API_KEY` is required and enforced via `require_env` (raises a
  clear error rather than silently running unauthenticated, which Census's
  API would otherwise turn into a confusing downstream JSON-decode
  failure); never hardcoded anywhere in source (grepped the full tree);
  redacted before being persisted to Snowflake (`source_url` column); and
  now also redacted from its own exception path (finding 2).
- **SEC EDGAR fair-access `User-Agent` compliance** (scope item 2): every
  `EdgarClient` request carries `User-Agent: "public-company-market-sizing-
  benchmark ethan_enrique_01@hotmail.com"` — a real, identifying app name
  plus a real contact email, matching SEC's fair-access policy
  (sec.gov/os/webmaster-faq#developers) exactly; not a generic
  `python-requests/...` default and not a placeholder. Configurable via
  `SEC_EDGAR_USER_AGENT` (`.env.example`), with the same compliant string
  as a hardcoded fallback if unset — so the collector cannot silently run
  SEC-non-compliant even on a misconfigured environment. Self-throttled to
  0.15s/request (well under SEC's ~10 req/s guidance), confirmed in
  `edgar_collector/client.py`.
- **Airflow's own credential/connection storage** (scope item 3): Airflow
  Connections and Variables are deliberately *not* used for any secret
  (decision 0004's own explicit design) — both DAGs' `BashOperator` tasks
  inherit the project root's real `.env` via subprocess environment
  inheritance (`append_env=True`), the same single credential-storage
  mechanism the collectors already use directly; Airflow Variables are
  used only for non-secret run parameters (`edgar_target_sic`,
  `edgar_max_companies`, `bls_census_target_naics`). Airflow's own
  metadata DB (SQLite), Fernet encryption key, and generated webserver
  admin-password file (`orchestration/airflow_home/
  simple_auth_manager_passwords.json.generated`) all live under
  `orchestration/airflow_home/`, which is gitignored and has never been
  tracked (confirmed: `git ls-files orchestration/` returns only
  `dags/*.py` and `README.md`). Grepped both DAG files and every
  collector/`app/` module for `logger.*`/`print(` calls anywhere near a
  credential-shaped variable name — none log a credential value (finding 2
  was the one real gap, now fixed).
- **General secrets hygiene** (scope item 5): `.env` has been gitignored
  since this repo's very first tracked state (`.gitignore`'s current
  content excludes `.env`/`.env.*` with `.env.example` explicitly
  un-ignored) and was never committed — confirmed by `git log --all
  --oneline -- .env '**/.env'` returning zero commits. `git log --all -p`
  over the full 11-commit history, grepped for credential-shaped
  assignments (`SNOWFLAKE_PASSWORD=`, `CENSUS_API_KEY=<value>`,
  `BLS_API_KEY=<value>`, PEM private-key headers, AWS/Slack token
  patterns), returned zero matches. `git ls-files | xargs grep` across
  every currently-tracked file for the same patterns: zero matches. No
  local venv, Airflow metadata state, or dbt run-artifact directory is
  tracked (`.venv/`, `orchestration/.venv-airflow/`,
  `orchestration/airflow_home/`, `transform/.venv-dbt/`,
  `transform/target/` all correctly gitignored and absent from `git
  ls-files`).
- **Parameterized SQL throughout**: every query in
  `app/data/queries.py` and `collectors/common/src/market_sizing_common/
  snowflake_io.py` binds user- or config-derived values as `%s`
  parameters, never string-interpolated into SQL — including `sic`, which
  also passes through `app/api/schemas.py`'s constrained-input validation
  against the real, live-discovered SIC universe one layer up (defense in
  depth, matching `cross-cloud-spend-trace`'s own established pattern). No
  SQL injection surface found.
- **No secret in the frontend bundle**: grepped `frontend/src` and the
  built `frontend/dist` for every credential env-var name used anywhere in
  the collectors/backend — zero matches, consistent with `app/`'s FastAPI
  backend being the only thing that ever holds a live Snowflake
  connection; the frontend only ever calls that backend's own JSON API.
- **This review's own operational discipline**: no command in this pass
  ever printed `.env`'s contents or any live credential value — env-var
  presence was checked by length only (`SET (len=N)`), never by value; the
  live Snowflake probes above return grant metadata and query-history
  access-denial errors, never a password; the incident class named in this
  task's own brief (`docker compose config` interpolating real secrets
  into a review session, as happened once on `cross-cloud-spend-trace`)
  was not repeated — `docker-compose.yml` was read as a plain file, never
  run through Compose's own config-resolution/interpolation path.

## Consequences

- Finding 2 (Census key redaction) and finding 3 (`.dockerignore`) are
  fixed in this same pass, verified live/structurally, with a regression
  test added for finding 2. No further code change needed for either.
- Finding 4 (non-root container user) is handed to `developer`: add `USER`
  to both Dockerfiles and verify with a real `docker compose build &&
  docker compose run --rm <name>` against Ethan's own Docker runtime — the
  same hands-on Docker step already owed since Phase 3/4's disclosed
  sandbox gap. Low severity; does not block this phase or Phase 12.
- Finding 1's answer to the roadmap's own named risk is unambiguous and
  positive: **the Snowflake reuse decision's isolation design is real,
  live-verified, and holds** — `MARKET_SIZING_READER` cannot read
  `cross-cloud-spend-trace`'s data, cannot read account-wide usage
  metering that would reveal the other project's activity, and cannot
  escalate its own privileges. The one confirmed coupling (shared
  `SPEND_LENS_WH` compute) is exactly the one already disclosed in
  decision 0001 and the roadmap's RAID — nothing new or undisclosed
  surfaced. This closes the roadmap RAID's Snowflake-coupling risk line as
  "assessed, coupling is compute-only, isolation confirmed" rather than
  leaving it as an open question.
- Nothing found rises to a severity that should block Phase 12 (QA
  sign-off) — the one real credential-exposure-shaped gap (finding 2) is
  fixed and regression-tested; the one unfixed item (finding 4) is
  low-severity and explicitly non-blocking, same disposition
  `cross-cloud-spend-trace`'s own equivalent finding received.

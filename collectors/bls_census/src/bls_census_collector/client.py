"""BLS QCEW + Census Economic Census HTTP clients.

## BLS QCEW — genuinely no API key required

BLS's Quarterly Census of Employment and Wages "small file" open-data API
(`https://data.bls.gov/cew/data/api/{year}/a/industry/{industry_code}.csv`) is
a separate, key-free endpoint from BLS's registered `api.bls.gov/publicAPI/v2`
time-series API. Verified live while building this collector: no
`BLS_API_KEY` needed at all for national annual establishment-count/wage data
by industry code.

A real, documented limitation discovered the same way: this endpoint does
**not** publish every NAICS code at every aggregation level nationally — e.g.
`511210` (Software Publishers, 6-digit), `5112` (4-digit), and `511` (3-digit)
all 404 for real, current years, while the 2-digit NAICS sector `51`
(Information) and several *other* 3-6-digit codes in *different* families
(e.g. `722` Food Services, `6221` General Medical Hospitals) resolve fine —
confirmed by direct testing against the live endpoint, not assumed from
documentation. This is disclosure-driven small-file publication, not a
predictable digit-count rule, so `qcew_industry_national` walks the requested
code down one digit at a time to the 2-digit sector level (which is always
published) and records both the requested and resolved code plus whether a
fallback occurred — an honest, inspectable degradation, not a silent
substitution.

## Census Economic Census — API key required (verified live)

Every Census dataset this project needs (`cbp`, `ecnbasic`) returned an
explicit "Missing Key" HTML error page for unauthenticated requests when
tested live while building this collector — Census's API enforces a key
across the board now, unlike BLS's QCEW small-file endpoint. `ecnbasic`
(Economic Census US Basic Data, vintages 2012/2017/2022) is the dataset used
here for `RCPTOT` (total receipts) — decision 0002 Lens 2's actual named
receipts figure — confirmed to exist and carry `RCPTOT`/`ESTAB`/`EMP`/`PAYANN`
by inspecting its live `variables.json` (which, unlike its data endpoint,
does not require a key).
"""
from __future__ import annotations

import logging

import requests

from market_sizing_common.config import optional_env, require_env

logger = logging.getLogger(__name__)

_QCEW_FALLBACK_FLOOR_LENGTH = 2  # BLS QCEW's 2-digit NAICS sector codes are always published


class BlsQcewClient:
    BASE_URL = "https://data.bls.gov/cew/data/api"

    def __init__(self, session: requests.Session | None = None):
        self.session = session or requests.Session()

    def _fetch_csv(self, year: int, industry_code: str) -> str | None:
        url = f"{self.BASE_URL}/{year}/a/industry/{industry_code}.csv"
        response = self.session.get(url, timeout=30)
        if response.status_code == 404:
            return None
        response.raise_for_status()
        return response.text

    def qcew_industry_national(self, year: int, industry_code: str) -> tuple[str, str, bool, str]:
        """Returns (csv_text, resolved_code, fell_back, source_url) for the
        requested industry code, walking one digit at a time down to the
        2-digit NAICS sector if the exact code isn't published nationally at
        the small-file endpoint (see module docstring). Raises if even the
        2-digit sector 404s (would indicate a genuinely invalid code, not a
        disclosure gap)."""
        code = industry_code
        while True:
            csv_text = self._fetch_csv(year, code)
            source_url = f"{self.BASE_URL}/{year}/a/industry/{code}.csv"
            if csv_text is not None:
                fell_back = code != industry_code
                if fell_back:
                    logger.warning(
                        "bls: industry code %s not published at national annual level for %s; "
                        "fell back to %s",
                        industry_code, year, code,
                    )
                return csv_text, code, fell_back, source_url
            if len(code) <= _QCEW_FALLBACK_FLOOR_LENGTH:
                raise RuntimeError(
                    f"BLS QCEW: no national annual data for industry code {industry_code} "
                    f"even after falling back to its {_QCEW_FALLBACK_FLOOR_LENGTH}-digit sector ({code})"
                )
            code = code[:-1]


class CensusClient:
    BASE_URL = "https://api.census.gov/data"

    def __init__(self, session: requests.Session | None = None, api_key: str | None = None):
        self.session = session or requests.Session()
        self._api_key = api_key if api_key is not None else optional_env("CENSUS_API_KEY")

    def economic_census_receipts(self, naics_code: str, *, vintage_year: int = 2017) -> tuple[list[dict], str]:
        """Total receipts (`RCPTOT`), establishment count (`ESTAB`),
        employment (`EMP`), and annual payroll (`PAYANN`) for a NAICS code
        from the Economic Census `ecnbasic` dataset — decision 0002 Lens 2's
        named receipts source. Requires `CENSUS_API_KEY` (see .env.example);
        raises a clear `RuntimeError` (not a silent empty result) if it's
        missing, since Census's API returns an HTML "Missing Key" page rather
        than a JSON error for this case, which would otherwise fail
        confusingly deep in JSON parsing."""
        key = require_env("CENSUS_API_KEY") if self._api_key is None else self._api_key
        url = (
            f"{self.BASE_URL}/{vintage_year}/ecnbasic"
            f"?get=NAICS2017,RCPTOT,ESTAB,EMP,PAYANN,FIRM&for=us:*&NAICS2017={naics_code}&key={key}"
        )
        # The key lives in the query string (Census's API design, not this
        # collector's choice). requests/urllib3 embed the *full* request URL
        # -- key included -- in their own exception messages on network-level
        # failures (timeout, connection error, DNS failure), which would
        # otherwise leak the raw key into Airflow task logs / container logs
        # / any uncaught-exception traceback (Phase 11 security review,
        # finding: CWE-532). Catch here and re-raise with the same key
        # redaction already applied to the persisted source_url below, before
        # any framework code gets a chance to log the raw URL.
        try:
            response = self.session.get(url, timeout=30)
            response.raise_for_status()
        except requests.exceptions.RequestException as exc:
            raise RuntimeError(
                f"Census API request failed ({type(exc).__name__}): "
                f"{str(exc).replace(key, '***')}"
            ) from None
        # An invalid/missing key doesn't raise via status code — Census
        # redirects to an HTML "Missing Key" page with a final 200 (verified
        # live while building this collector), so a content-type check is the
        # only reliable way to catch it before a confusing raw JSON-decode error.
        if "json" not in response.headers.get("Content-Type", ""):
            raise RuntimeError(
                "Census API did not return JSON — likely an invalid or missing "
                "CENSUS_API_KEY (Census returns an HTML 'Missing Key' page, not "
                f"a 4xx status, for this case). Response snippet: {response.text[:200]!r}"
            )
        rows = response.json()
        header, *data_rows = rows
        records = [dict(zip(header, row)) for row in data_rows]
        # key redacted from the landed source_url — never persist a credential value
        redacted_url = url.replace(key, "***")
        return records, redacted_url

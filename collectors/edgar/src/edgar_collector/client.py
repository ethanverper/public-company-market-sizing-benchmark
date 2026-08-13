"""SEC EDGAR HTTP client. No API key or account exists for EDGAR's XBRL
company-facts/frames APIs — the only requirement is a compliant `User-Agent`
header per SEC's fair-access policy
(https://www.sec.gov/os/webmaster-faq#developers): a real, identifying app
name plus a real contact email. SEC actively rate-limits/blocks requests with
missing or generic (e.g. default `python-requests/...`) User-Agent strings, so
every request through this client carries one — see
`market_sizing_common.config.sec_user_agent`.

Also self-throttles to SEC's documented fair-access guidance (no more than
~10 requests/second, and this collector runs meaningfully under that) via a
simple fixed delay between requests — good citizenship for a shared public
resource, not just avoiding a block.
"""
from __future__ import annotations

import logging
import time

import requests

from market_sizing_common.config import sec_user_agent

logger = logging.getLogger(__name__)

_MIN_REQUEST_INTERVAL_SECONDS = 0.15  # well under SEC's ~10 req/s guidance
_last_request_at: float = 0.0


class EdgarClient:
    def __init__(self, session: requests.Session | None = None):
        self.session = session or requests.Session()
        self.session.headers.update(
            {
                "User-Agent": sec_user_agent(),
                "Accept-Encoding": "gzip, deflate",
            }
        )

    def _throttled_get(self, url: str) -> requests.Response:
        global _last_request_at
        elapsed = time.monotonic() - _last_request_at
        if elapsed < _MIN_REQUEST_INTERVAL_SECONDS:
            time.sleep(_MIN_REQUEST_INTERVAL_SECONDS - elapsed)
        response = self.session.get(url, timeout=30)
        _last_request_at = time.monotonic()
        return response

    def get_json(self, url: str) -> dict | None:
        response = self._throttled_get(url)
        if response.status_code == 404:
            return None
        response.raise_for_status()
        return response.json()

    def get_text(self, url: str) -> str:
        response = self._throttled_get(url)
        response.raise_for_status()
        return response.text

    def company_facts(self, cik: int) -> dict | None:
        """`https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json`
        — full XBRL fact history for one filer. Returns None (not raised) for
        a CIK with no XBRL facts on file (e.g. a shell/non-operating filer) —
        decision 0002's stated default is to exclude, not fail loudly on
        every gap in a large discovered universe."""
        return self.get_json(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json")

    def submission(self, cik: int) -> dict | None:
        """`https://data.sec.gov/submissions/CIK##########.json` — company
        metadata: name, SIC, SIC description, fiscal year end, filer
        category, tickers/exchanges."""
        return self.get_json(f"https://data.sec.gov/submissions/CIK{cik:010d}.json")

    def sic_index_atom(self, sic: str, *, count: int = 100) -> str:
        """`browse-edgar`'s Atom feed of companies registered under a given
        SIC code — the real, documented EDGAR endpoint for discovering a
        SIC-code universe (decision 0002, issue-tree node B1: comp-set
        membership). Only the `<cik>` values are reliable in this feed's XML
        (the `<company-info name="...">` attribute and `<entry title="...">`
        are a known SEC rendering artifact — literal Perl array references
        leak into that text, e.g. `ARRAY(0x...)` — confirmed live while
        building this collector; company names are re-fetched from the
        `submissions` API instead, which returns clean data)."""
        return self.get_text(
            "https://www.sec.gov/cgi-bin/browse-edgar"
            f"?action=getcompany&SIC={sic}&type=10-K&dateb=&owner=include&count={count}&output=atom"
        )

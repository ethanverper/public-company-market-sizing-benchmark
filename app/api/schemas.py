"""Pydantic response models -- the JSON contract the frontend builds
against. Field names are the mart column names lowercased, unchanged
(no renaming layer) so a reader tracing a number on screen back to
`docs/decisions/0005-...md`/`0006-...md` can match the field name directly
against the model's own `select` in `app/data/queries.py` / `transform/models/marts/*.sql`.
"""
from __future__ import annotations

from pydantic import BaseModel


class SicCodeOption(BaseModel):
    sic: str
    sic_description: str
    known_filer_count: int
    resolved_filer_count: int
    first_discovered_at: str | None = None
    last_discovered_at: str | None = None


class TamEstimate(BaseModel):
    sic: str
    sic_description: str
    fiscal_year: int
    is_most_recent_fiscal_year: bool
    lens1_public_company_revenue: float | None
    lens2_total_industry_receipts: float | None
    filer_count: int
    sic_index_total_ciks: int | None
    sample_coverage_ratio: float | None
    pct_segment_sourced: float | None
    census_vintage_year: int | None
    coverage_interpretation: str
    public_market_coverage_ratio: float | None
    investigate_flag: str | None
    tam_low: float
    tam_high: float
    primary_lens: str
    flagged_for_investigation: bool
    no_government_crosscheck: bool
    thin_filer_count: bool
    limited_sample_coverage: bool
    confidence_tier: str


class CompanyFinancials(BaseModel):
    cik: int
    entity_name: str
    sic: str
    sic_description: str
    fiscal_year: int
    fiscal_year_label: int | None = None
    revenue: float | None
    revenue_growth_yoy: float | None
    revenue_cagr_3yr: float | None
    gross_profit: float | None
    gross_profit_is_derived: bool | None
    gross_margin: float | None
    operating_margin: float | None
    net_margin: float | None
    sga_pct_revenue: float | None
    rnd_pct_revenue: float | None
    total_assets: float | None
    stockholders_equity: float | None
    asset_turnover: float | None
    total_debt: float | None
    total_debt_is_unknown: bool | None
    leverage_debt_to_equity: float | None
    meets_peer_set_criteria: bool


class PeerBenchmarkRow(BaseModel):
    cik: int
    entity_name: str
    metric_category: str
    metric_name: str
    metric_value: float | None
    is_peer_eligible: bool
    peer_n: int | None
    peer_p25: float | None
    peer_median: float | None
    peer_p75: float | None
    peer_min: float | None
    peer_max: float | None
    peer_stats_low_n: bool | None
    quartile_position: str | None


class PeerBenchmarkStat(BaseModel):
    metric_category: str
    metric_name: str
    peer_n: int
    peer_p25: float | None
    peer_median: float | None
    peer_p75: float | None
    peer_min: float | None
    peer_max: float | None
    low_n_flag: bool


class CompanyMeta(BaseModel):
    cik: int
    entity_name: str
    sic: str
    sic_description: str
    tickers: str | None
    exchanges: str | None
    category: str | None
    fiscal_year_end: str | None
    source_url: str | None


class BenchmarkResponse(BaseModel):
    sic: str
    fiscal_year: int
    companies: list[CompanyFinancials]
    peer_benchmark: list[PeerBenchmarkRow]
    peer_stats: list[PeerBenchmarkStat]

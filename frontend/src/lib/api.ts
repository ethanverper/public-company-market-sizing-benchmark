// Typed client for app/api/routes.py's JSON contract. Field names mirror
// the mart columns unchanged (see app/api/schemas.py) so a value on screen
// traces directly back to docs/decisions/0005-...md / 0006-...md's SQL.

export interface SicCodeOption {
  sic: string
  sic_description: string
  known_filer_count: number
  resolved_filer_count: number
  first_discovered_at: string | null
  last_discovered_at: string | null
}

export interface TamEstimate {
  sic: string
  sic_description: string
  fiscal_year: number
  is_most_recent_fiscal_year: boolean
  lens1_public_company_revenue: number | null
  lens2_total_industry_receipts: number | null
  filer_count: number
  sic_index_total_ciks: number | null
  sample_coverage_ratio: number | null
  pct_segment_sourced: number | null
  census_vintage_year: number | null
  coverage_interpretation: string
  public_market_coverage_ratio: number | null
  investigate_flag: string | null
  tam_low: number
  tam_high: number
  primary_lens: string
  flagged_for_investigation: boolean
  no_government_crosscheck: boolean
  thin_filer_count: boolean
  limited_sample_coverage: boolean
  confidence_tier: 'low' | 'moderate' | 'high'
}

export interface CompanyFinancials {
  cik: number
  entity_name: string
  sic: string
  sic_description: string
  fiscal_year: number
  revenue: number | null
  revenue_growth_yoy: number | null
  revenue_cagr_3yr: number | null
  gross_profit: number | null
  gross_profit_is_derived: boolean | null
  gross_margin: number | null
  operating_margin: number | null
  net_margin: number | null
  sga_pct_revenue: number | null
  rnd_pct_revenue: number | null
  total_assets: number | null
  stockholders_equity: number | null
  asset_turnover: number | null
  total_debt: number | null
  total_debt_is_unknown: boolean | null
  leverage_debt_to_equity: number | null
  meets_peer_set_criteria: boolean
}

export interface PeerBenchmarkRow {
  cik: number
  entity_name: string
  metric_category: string
  metric_name: string
  metric_value: number | null
  is_peer_eligible: boolean
  peer_n: number | null
  peer_p25: number | null
  peer_median: number | null
  peer_p75: number | null
  peer_min: number | null
  peer_max: number | null
  peer_stats_low_n: boolean | null
  quartile_position: 'top_quartile' | 'above_median' | 'below_median' | 'bottom_quartile' | null
}

export interface PeerBenchmarkStat {
  metric_category: string
  metric_name: string
  peer_n: number
  peer_p25: number | null
  peer_median: number | null
  peer_p75: number | null
  peer_min: number | null
  peer_max: number | null
  low_n_flag: boolean
}

export interface CompanyMeta {
  cik: number
  entity_name: string
  sic: string
  sic_description: string
  tickers: string | null
  exchanges: string | null
  category: string | null
  fiscal_year_end: string | null
  source_url: string | null
}

export interface BenchmarkResponse {
  sic: string
  fiscal_year: number
  companies: CompanyFinancials[]
  peer_benchmark: PeerBenchmarkRow[]
  peer_stats: PeerBenchmarkStat[]
}

export interface InterpretationPending {
  status: 'pending_phase_9'
  sic: string
  fiscal_year: number
  note: string
}

export interface InterpretationReady {
  status: 'ready'
  sic: string
  fiscal_year: number
  situation: string
  question: string
  governing_thought: string
  market_size_finding: { action_title: string; body: string[] }
  competitive_position_finding: { action_title: string; body: string[] }
  methodology_confidence_finding: { action_title: string; body: string[] }
  key_takeaways: string[]
  author: string
}

export type InterpretationResponse = InterpretationPending | InterpretationReady

const BASE = '/api'

async function get<T>(path: string): Promise<T> {
  const resp = await fetch(`${BASE}${path}`)
  if (!resp.ok) {
    let detail = resp.statusText
    try {
      const body = await resp.json()
      if (typeof body?.detail === 'string') detail = body.detail
    } catch {
      // Non-JSON error body -- fall back to statusText above.
    }
    throw new Error(detail)
  }
  return resp.json() as Promise<T>
}

export const api = {
  sicCodes: () => get<SicCodeOption[]>('/sic-codes'),
  tam: (sic: string, fiscalYear?: number) =>
    get<TamEstimate>(`/tam?sic=${encodeURIComponent(sic)}${fiscalYear ? `&fiscal_year=${fiscalYear}` : ''}`),
  tamHistory: (sic: string) => get<TamEstimate[]>(`/tam/history?sic=${encodeURIComponent(sic)}`),
  benchmark: (sic: string, fiscalYear?: number) =>
    get<BenchmarkResponse>(`/benchmark?sic=${encodeURIComponent(sic)}${fiscalYear ? `&fiscal_year=${fiscalYear}` : ''}`),
  companies: (sic: string) => get<CompanyMeta[]>(`/companies?sic=${encodeURIComponent(sic)}`),
  interpretation: (sic: string, fiscalYear?: number) =>
    get<InterpretationResponse>(`/interpretation?sic=${encodeURIComponent(sic)}${fiscalYear ? `&fiscal_year=${fiscalYear}` : ''}`),
}

export const DEFAULT_SIC = '7372'

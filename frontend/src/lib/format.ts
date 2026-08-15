// Compact dollar/percent formatting for IBM Plex Mono figures (decision
// 0007 §4). formatUsdCompact rounds to the display precision only at the
// LAST step -- never mid-calculation -- so a $2,146,684,000 real figure
// reads as "$2.1B" without any of the underlying arithmetic losing
// precision first.

export function formatUsdCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(1)}T`
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`
  return `${sign}$${abs.toFixed(0)}`
}

export function formatUsdFull(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(decimals)}%`
}

export function formatRatio(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toFixed(decimals)
}

export const QUARTILE_LABEL: Record<string, string> = {
  top_quartile: 'Top quartile',
  above_median: 'Above median',
  below_median: 'Below median',
  bottom_quartile: 'Bottom quartile',
}

export const METRIC_LABEL: Record<string, string> = {
  revenue_growth_yoy: 'Revenue growth (YoY)',
  revenue_cagr_3yr: 'Revenue CAGR (3-yr)',
  gross_margin: 'Gross margin',
  operating_margin: 'Operating margin',
  net_margin: 'Net margin',
  sga_pct_revenue: 'SG&A % of revenue',
  rnd_pct_revenue: 'R&D % of revenue',
  asset_turnover: 'Asset turnover',
  leverage_debt_to_equity: 'Leverage (Debt/Equity)',
}

// Real values, per transform/models/intermediate/int_comp_financials_metrics_long.sql
// (decision 0002 §3's four benchmarking categories, cut by financial-statement source).
export const METRIC_CATEGORY_LABEL: Record<string, string> = {
  A_growth_scale: 'A. Growth & Scale',
  B_profitability_waterfall: 'B. Profitability / Margin Waterfall',
  C_cost_investment_intensity: 'C. Cost & Investment Intensity',
  D_capital_efficiency_balance_sheet: 'D. Capital Efficiency & Balance-Sheet Health',
}

export const METRIC_IS_RATIO = new Set([
  'revenue_growth_yoy',
  'revenue_cagr_3yr',
  'gross_margin',
  'operating_margin',
  'net_margin',
  'sga_pct_revenue',
  'rnd_pct_revenue',
])

export function formatMetricValue(metricName: string, value: number | null | undefined): string {
  if (METRIC_IS_RATIO.has(metricName)) return formatPercent(value)
  return formatRatio(value)
}

export const COVERAGE_LABEL: Record<string, string> = {
  public_company_dominated: 'Public-company dominated',
  meaningful_private_share: 'Meaningful private-market share',
  private_company_dominated: 'Private-company dominated',
  no_lens2_data: 'No government cross-check available',
}

export const PRIMARY_LENS_LABEL: Record<string, string> = {
  lens1_public_filer_aggregate: 'Lens 1 — Public-filer aggregate',
  both_lenses_material: 'Both lenses — jointly material',
  lens2_total_industry: 'Lens 2 — Total industry (Census)',
  lens1_only_no_crosscheck: 'Lens 1 only — no cross-check',
}

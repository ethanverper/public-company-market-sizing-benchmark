import { describe, expect, it } from 'vitest'
import { formatUsdCompact, formatPercent, formatMetricValue } from './format'

describe('formatUsdCompact', () => {
  it('formats the real SIC 7372 FY2025 Lens 1/Lens 2 figures (docs/decisions/0006-...md)', () => {
    expect(formatUsdCompact(2146684000)).toBe('$2.1B')
    expect(formatUsdCompact(276234048000)).toBe('$276.2B')
  })

  it('never truncates a small real value to "$0" the way cross-cloud-spend-trace once did (decision 0006 there)', () => {
    // A hypothetical sub-thousand-dollar figure (e.g. 1606 Corp's real few-
    // thousand-dollar shell-filer revenue in an earlier fiscal year) must
    // still render a real, non-zero digit -- not collapse to "$0".
    expect(formatUsdCompact(1603)).toBe('$1.6K')
    expect(formatUsdCompact(13944)).toBe('$13.9K')
  })

  it('handles null/undefined without throwing', () => {
    expect(formatUsdCompact(null)).toBe('—')
    expect(formatUsdCompact(undefined)).toBe('—')
  })

  it('handles negative values (a real operating-margin-driven loss)', () => {
    expect(formatUsdCompact(-1759782)).toBe('-$1.8M')
  })
})

describe('formatPercent', () => {
  it('formats the real hand-verified gross-margin figures (decision 0006)', () => {
    expect(formatPercent(0.4899078408575608)).toBe('49.0%')
    expect(formatPercent(0.33870334089769505)).toBe('33.9%')
  })
})

describe('formatMetricValue', () => {
  it('routes ratio metrics to percent formatting and non-ratio metrics to a plain ratio', () => {
    expect(formatMetricValue('gross_margin', 0.4899)).toBe('49.0%')
    expect(formatMetricValue('asset_turnover', 0.5668)).toBe('0.57')
    expect(formatMetricValue('leverage_debt_to_equity', 0.5382)).toBe('0.54')
  })

  it('handles a null metric value (a company missing that concept, e.g. ACI Worldwide never tags R&D)', () => {
    expect(formatMetricValue('rnd_pct_revenue', null)).toBe('—')
  })
})

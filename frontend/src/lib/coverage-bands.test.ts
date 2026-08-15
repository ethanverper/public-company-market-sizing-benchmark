import { describe, expect, it } from 'vitest'
import { classifyCoverageRatio } from './coverage-bands'

describe('classifyCoverageRatio', () => {
  it('classifies the real SIC 7372 FY2025 ratio (~0.78%) as private_company_dominated, no investigate flag (filer_count=3 < 5)', () => {
    // Real: lens1 $2,146,684,000 / lens2 $276,234,048,000 = 0.0077709...
    const ratio = 2146684000 / 276234048000
    const { interpretation, investigateFlag } = classifyCoverageRatio(ratio, 3)
    expect(interpretation).toBe('private_company_dominated')
    // Below the 0.10 investigate threshold, but filer_count=3 < 5, so the
    // flag does NOT fire -- matches mart_market_sizing.sql's "and filer_count >= 5" guard.
    expect(investigateFlag).toBeNull()
  })

  it('classifies the real SIC 7372 FY2012 ratio (0.60%, filer_count=5) as investigate_comp_set_too_narrow (decision 0005)', () => {
    const { interpretation, investigateFlag } = classifyCoverageRatio(0.006, 5)
    expect(interpretation).toBe('private_company_dominated')
    expect(investigateFlag).toBe('investigate_comp_set_too_narrow')
  })

  it('matches the exact >0.70 / >=0.30 boundary asymmetry from the real SQL', () => {
    expect(classifyCoverageRatio(0.7, 10).interpretation).toBe('meaningful_private_share') // exactly 0.70 -> NOT >0.70
    expect(classifyCoverageRatio(0.7000001, 10).interpretation).toBe('public_company_dominated')
    expect(classifyCoverageRatio(0.3, 10).interpretation).toBe('meaningful_private_share') // exactly 0.30 IS >=0.30
    expect(classifyCoverageRatio(0.2999999, 10).interpretation).toBe('private_company_dominated')
  })

  it('flags a >100% ratio as a crosswalk/segment mismatch regardless of filer count', () => {
    expect(classifyCoverageRatio(1.01, 1).investigateFlag).toBe('investigate_crosswalk_or_segment_mismatch')
    expect(classifyCoverageRatio(1.0, 50).investigateFlag).toBeNull() // exactly 1.00 -> NOT >1.00
  })

  it('reports no_lens2_data when there is no government cross-check to divide by', () => {
    expect(classifyCoverageRatio(null, 3)).toEqual({ interpretation: 'no_lens2_data', investigateFlag: null })
  })
})

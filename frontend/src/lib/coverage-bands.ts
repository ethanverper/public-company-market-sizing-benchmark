// Pure re-implementation of transform/models/marts/mart_market_sizing.sql's
// coverage_interpretation / investigate_flag case statements, extracted so
// Learning's CoverageRatioExplorer can compute the real classification
// client-side (against a reader's hypothetical ratio) without a network
// round-trip -- and so the classification logic itself can be unit tested
// against the real SIC 7372 FY2025 figure (decision 0006), the same
// "real numbers, not fixtures" discipline this project's other lib tests
// already established (distribution-math.test.ts, format.test.ts).
//
// Mirrors the SQL exactly, including its operators (note the asymmetric
// >0.70 / >=0.30 boundary, and >1.00 / <0.10 for the investigate flags):
//
//   when lens2_total_industry_receipts is null   -> 'no_lens2_data'
//   when public_market_coverage_ratio > 0.70     -> 'public_company_dominated'
//   when public_market_coverage_ratio >= 0.30    -> 'meaningful_private_share'
//   else                                          -> 'private_company_dominated'
//
//   when ratio > 1.00                             -> 'investigate_crosswalk_or_segment_mismatch'
//   when ratio < 0.10 and filer_count >= 5        -> 'investigate_comp_set_too_narrow'
//   else                                           -> null

export type CoverageInterpretation =
  | 'public_company_dominated'
  | 'meaningful_private_share'
  | 'private_company_dominated'
  | 'no_lens2_data'

export type InvestigateFlag =
  | 'investigate_crosswalk_or_segment_mismatch'
  | 'investigate_comp_set_too_narrow'
  | null

export function classifyCoverageRatio(
  ratio: number | null,
  filerCount: number
): { interpretation: CoverageInterpretation; investigateFlag: InvestigateFlag } {
  if (ratio === null) {
    return { interpretation: 'no_lens2_data', investigateFlag: null }
  }

  const interpretation: CoverageInterpretation =
    ratio > 0.7 ? 'public_company_dominated' : ratio >= 0.3 ? 'meaningful_private_share' : 'private_company_dominated'

  const investigateFlag: InvestigateFlag =
    ratio > 1.0
      ? 'investigate_crosswalk_or_segment_mismatch'
      : ratio < 0.1 && filerCount >= 5
        ? 'investigate_comp_set_too_narrow'
        : null

  return { interpretation, investigateFlag }
}

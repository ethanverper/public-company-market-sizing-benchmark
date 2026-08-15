// Pure re-implementation of transform/models/marts/mart_comp_peer_benchmark.sql's
// quartile_position case statement, extracted so Learning's
// QuartilePositionExplorer can classify a reader's hypothetical value
// client-side against the real, hand-verified SIC 7372 FY2025 gross-margin
// cut points (decision 0006) without a network round-trip.
//
// Mirrors the SQL's exact boundary convention (ties go to the HIGHER band):
//   value >= p75      -> 'top_quartile'
//   value >= median    -> 'above_median'
//   value >= p25       -> 'below_median'
//   else                -> 'bottom_quartile'

export type QuartilePosition = 'top_quartile' | 'above_median' | 'below_median' | 'bottom_quartile'

export function classifyQuartilePosition(value: number, p25: number, median: number, p75: number): QuartilePosition {
  if (value >= p75) return 'top_quartile'
  if (value >= median) return 'above_median'
  if (value >= p25) return 'below_median'
  return 'bottom_quartile'
}

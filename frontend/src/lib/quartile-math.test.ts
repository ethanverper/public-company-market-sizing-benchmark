import { describe, expect, it } from 'vitest'
import { classifyQuartilePosition } from './quartile-math'

// Real, hand-verified SIC 7372 FY2025 gross-margin peer cut points
// (decision 0006's own verification section, matched to `mart_peer_benchmark_stats`
// to 6 decimal places): p25=0.376504, median=0.414306, p75=0.452107.
const P25 = 0.376504
const MEDIAN = 0.414306
const P75 = 0.452107

describe('classifyQuartilePosition', () => {
  it('places the real ACI Worldwide gross margin (48.9908%) as top_quartile', () => {
    expect(classifyQuartilePosition(0.489908, P25, MEDIAN, P75)).toBe('top_quartile')
  })

  it('places the real 3D Systems gross margin (33.8703%) as bottom_quartile', () => {
    expect(classifyQuartilePosition(0.338703, P25, MEDIAN, P75)).toBe('bottom_quartile')
  })

  it('ties go to the higher band, matching the SQL >= convention exactly', () => {
    expect(classifyQuartilePosition(P75, P25, MEDIAN, P75)).toBe('top_quartile')
    expect(classifyQuartilePosition(MEDIAN, P25, MEDIAN, P75)).toBe('above_median')
    expect(classifyQuartilePosition(P25, P25, MEDIAN, P75)).toBe('below_median')
  })

  it('a value just under p25 lands bottom_quartile', () => {
    expect(classifyQuartilePosition(P25 - 0.0001, P25, MEDIAN, P75)).toBe('bottom_quartile')
  })
})

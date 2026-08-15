import { describe, expect, it } from 'vitest'
import { fraction } from './distribution-math'

describe('fraction', () => {
  it('places the real SIC 7372 FY2025 gross-margin peer pair correctly (decision 0006)', () => {
    // ACI Worldwide 48.9908%, 3D Systems 33.8703% -- the real min/max of a
    // 2-company peer group IS the two companies' own values.
    const min = 0.33870334089769505
    const max = 0.4899078408575608
    expect(fraction(min, min, max)).toBe(0)
    expect(fraction(max, min, max)).toBe(1)
  })

  it('centers a value when min === max (a real degenerate n=1 peer group, e.g. rnd_pct_revenue)', () => {
    expect(fraction(0.168, 0.168, 0.168)).toBe(0.5)
  })

  it('clamps a non-peer-eligible company shown for context outside the eligible min/max (1606 Corp)', () => {
    // 1606 Corp's own metric_value can fall outside the peer-eligible
    // min/max (it is not counted in that distribution) -- the marker must
    // still clamp into [0, 1], never render off the strip.
    expect(fraction(-10, 0, 1)).toBe(0)
    expect(fraction(10, 0, 1)).toBe(1)
  })
})

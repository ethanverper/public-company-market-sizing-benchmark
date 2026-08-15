/** Shared position math for `PeerDistributionStrip` -- extracted so the
 * real, decision-0006-verified peer-quartile numbers can be tested without
 * mounting a DOM component. */
export function fraction(value: number, min: number, max: number): number {
  if (max === min) return 0.5
  return Math.min(1, Math.max(0, (value - min) / (max - min)))
}

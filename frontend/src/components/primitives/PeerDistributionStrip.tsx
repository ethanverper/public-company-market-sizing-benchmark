import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { cn } from '@/lib/utils'
import { QUARTILE_LABEL, formatMetricValue } from '@/lib/format'
import { fraction } from '@/lib/distribution-math'

const QUARTILE_COLOR: Record<string, string> = {
  bottom_quartile: 'var(--quartile-1)',
  below_median: 'var(--quartile-2)',
  above_median: 'var(--quartile-3)',
  top_quartile: 'var(--quartile-4)',
}

/** The single-hue quartile visual (decision 0007 §3/§5/§7) -- deliberately
 * NEVER a diverging red-to-green scale, since `quartile_position` is a
 * purely statistical placement (decision 0006 §2), not a good/bad
 * judgment. The company's own marker slides into its real position on
 * reveal; the strip itself fills left-to-right once. A non-peer-eligible
 * company (a shell/stale filer) renders with a flat neutral dashed marker,
 * never a fifth "worst" color on the same scale. */
export function PeerDistributionStrip({
  metricName,
  entityName,
  value,
  peerP25,
  peerMedian,
  peerP75,
  peerMin,
  peerMax,
  quartilePosition,
  isPeerEligible,
  className,
}: {
  metricName: string
  entityName: string
  value: number | null
  peerP25: number | null
  peerMedian: number | null
  peerP75: number | null
  peerMin: number | null
  peerMax: number | null
  quartilePosition: 'top_quartile' | 'above_median' | 'below_median' | 'bottom_quartile' | null
  isPeerEligible: boolean
  className?: string
}) {
  const markerRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)

  const hasDistribution = peerMin !== null && peerMax !== null && peerP25 !== null && peerMedian !== null && peerP75 !== null
  const min = peerMin ?? 0
  const max = peerMax ?? 1
  const p25f = hasDistribution ? fraction(peerP25!, min, max) : 0.25
  const medf = hasDistribution ? fraction(peerMedian!, min, max) : 0.5
  const p75f = hasDistribution ? fraction(peerP75!, min, max) : 0.75
  const valueFraction = value !== null && hasDistribution ? fraction(value, min, max) : null

  useEffect(() => {
    if (valueFraction === null) return
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(fillRef.current, { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power1.out', transformOrigin: 'left' })
      gsap.fromTo(
        markerRef.current,
        { left: '0%', opacity: 0 },
        { left: `${valueFraction * 100}%`, opacity: 1, duration: 0.35, ease: 'power1.out', delay: 0.05 }
      )
    })
    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(fillRef.current, { scaleX: 1 })
      gsap.set(markerRef.current, { left: `${valueFraction * 100}%`, opacity: 1 })
    })
    return () => mm.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueFraction, metricName])

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{entityName}</span>
        <span className="flex items-center gap-1.5 font-mono tabular-nums">
          {value !== null ? formatMetricValue(metricName, value) : '—'}
          {quartilePosition && (
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              <span
                className="h-2 w-2 rounded-sm"
                style={{ background: QUARTILE_COLOR[quartilePosition] }}
                aria-hidden
              />
              {QUARTILE_LABEL[quartilePosition]}
            </span>
          )}
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          ref={fillRef}
          className="absolute inset-y-0 left-0 w-full rounded-full"
          style={{
            background: `linear-gradient(to right,
              var(--quartile-1) 0%, var(--quartile-1) ${p25f * 100}%,
              var(--quartile-2) ${p25f * 100}%, var(--quartile-2) ${medf * 100}%,
              var(--quartile-3) ${medf * 100}%, var(--quartile-3) ${p75f * 100}%,
              var(--quartile-4) ${p75f * 100}%, var(--quartile-4) 100%)`,
          }}
        />
        {valueFraction !== null && (
          <div
            ref={markerRef}
            className={cn(
              'absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-background',
              isPeerEligible ? 'border-foreground' : 'border-dashed border-not-eligible'
            )}
            style={{ left: '0%' }}
            aria-hidden
          />
        )}
      </div>
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { cn } from '@/lib/utils'

const TIER_STYLE: Record<string, string> = {
  low: 'bg-caution/15 border-caution/40 text-caution',
  moderate: 'bg-muted border-border text-foreground',
  high: 'bg-assured/15 border-assured/40 text-assured',
}

const TIER_LABEL: Record<string, string> = {
  low: 'low confidence',
  moderate: 'moderate confidence',
  high: 'high confidence',
}

/** `confidence_tier`'s visual treatment (decision 0007 §3/§7): single-hue
 * per tier, NEVER a colored dot or traffic light -- a traffic light would
 * read as a health check ("is this data OK?") when the real meaning is
 * narrower ("this is a documented, re-computable sample-coverage rule").
 * Flanked by the same bracket motif as `RangeBracket` (`[ low confidence ]`)
 * -- a documented, bounded claim, not a badge of approval. Animates as a
 * single "stamp" on mount (scale 0.92->1, back.out ease), never repeating. */
export function ConfidenceChip({ tier, className }: { tier: 'low' | 'moderate' | 'high'; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(ref.current, { scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: 'back.out(1.4)' })
    })
    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(ref.current, { scale: 1, opacity: 1 })
    })
    return () => mm.revert()
  }, [tier])

  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums',
        TIER_STYLE[tier],
        className
      )}
    >
      <span aria-hidden className="font-light opacity-70">
        [
      </span>
      {TIER_LABEL[tier]}
      <span aria-hidden className="font-light opacity-70">
        ]
      </span>
    </span>
  )
}

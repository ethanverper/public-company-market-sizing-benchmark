import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { cn } from '@/lib/utils'

/** This project's signature device (decision 0007 §2/§5): a literal
 * bracket, `[ low — high ]`, used everywhere a range -- never a point --
 * is the honest answer. The two bracket glyphs animate from closed
 * (touching) to their real open width on mount, synced with a count-up on
 * the low/high numbers finishing exactly as the brackets finish opening --
 * this isn't decorative, it *performs* decision 0002/0006's own standing
 * rule that a range is reported, a point is never invented. Fires once per
 * mount, respects prefers-reduced-motion via gsap.matchMedia. */
export function RangeBracket({
  low,
  high,
  format,
  lowLabel,
  highLabel,
  size = 'lg',
  className,
}: {
  low: number
  high: number
  format: (n: number) => string
  lowLabel?: string
  highLabel?: string
  size?: 'md' | 'lg' | 'xl'
  className?: string
}) {
  const leftRef = useRef<HTMLSpanElement>(null)
  const rightRef = useRef<HTMLSpanElement>(null)
  const lowTarget = useRef({ n: 0 })
  const highTarget = useRef({ n: 0 })
  const [lowDisplay, setLowDisplay] = useState(format(0))
  const [highDisplay, setHighDisplay] = useState(format(0))

  useEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline()
      tl.fromTo(
        leftRef.current,
        { x: 20, opacity: 0.4 },
        { x: 0, opacity: 1, duration: 0.45, ease: 'power2.out' },
        0
      )
      tl.fromTo(
        rightRef.current,
        { x: -20, opacity: 0.4 },
        { x: 0, opacity: 1, duration: 0.45, ease: 'power2.out' },
        0
      )
      tl.to(
        lowTarget.current,
        { n: low, duration: 0.45, ease: 'power2.out', onUpdate: () => setLowDisplay(format(lowTarget.current.n)) },
        0
      )
      tl.to(
        highTarget.current,
        { n: high, duration: 0.45, ease: 'power2.out', onUpdate: () => setHighDisplay(format(highTarget.current.n)) },
        0
      )
    })
    mm.add('(prefers-reduced-motion: reduce)', () => {
      setLowDisplay(format(low))
      setHighDisplay(format(high))
    })
    return () => mm.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [low, high])

  const numSize = size === 'xl' ? 'text-4xl md:text-6xl' : size === 'lg' ? 'text-3xl md:text-4xl' : 'text-xl md:text-2xl'
  const bracketSize = size === 'xl' ? 'text-5xl md:text-7xl' : size === 'lg' ? 'text-4xl md:text-5xl' : 'text-2xl'

  return (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      <div className="flex items-center gap-2 md:gap-3 font-mono tabular-nums text-foreground">
        <span ref={leftRef} className={cn('font-light text-primary', bracketSize)} aria-hidden>
          [
        </span>
        <span className={numSize}>{lowDisplay}</span>
        <span className="text-muted-foreground" aria-hidden>
          —
        </span>
        <span className={numSize}>{highDisplay}</span>
        <span ref={rightRef} className={cn('font-light text-primary', bracketSize)} aria-hidden>
          ]
        </span>
      </div>
      {(lowLabel || highLabel) && (
        <div className="flex justify-between text-[11px] uppercase tracking-wide text-muted-foreground font-sans px-1">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { cn } from '@/lib/utils'

/** A pulled-out number, IBM Plex Mono, per decision 0007 §4/§9. Counts up
 * from 0 on mount (Emil Kowalski-style: fast, purposeful, fires once,
 * never loops) using a caller-supplied `format` callback rather than a
 * hardcoded round -- cross-cloud-spend-trace's decision 0006 documents the
 * real bug class this avoids (a fixed-decimal round truncating a small
 * real value to "$0" mid-animation). Respects prefers-reduced-motion via
 * gsap.matchMedia, per this project's own motion language (decision 0007
 * §5). */
export function StatHighlight({
  value,
  format,
  label,
  className,
  size = 'md',
}: {
  value: number
  format: (n: number) => string
  label?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const [display, setDisplay] = useState(format(0))
  const target = useRef({ n: 0 })

  useEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.to(target.current, {
        n: value,
        duration: 0.9,
        ease: 'power2.out',
        onUpdate: () => setDisplay(format(target.current.n)),
      })
    })
    mm.add('(prefers-reduced-motion: reduce)', () => {
      setDisplay(format(value))
    })
    return () => mm.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const sizeClass = size === 'lg' ? 'text-4xl md:text-5xl' : size === 'sm' ? 'text-lg' : 'text-2xl md:text-3xl'

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <span className={cn('font-mono tabular-nums font-medium text-foreground', sizeClass)}>{display}</span>
      {label ? <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span> : null}
    </div>
  )
}

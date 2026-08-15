import type { ReactNode } from 'react'
import { Info, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Always-visible aside for a caveat a reader would form a wrong mental
 * model without (decision 0007 §7/§9, project-standards rule 15's
 * callout-vs-footnote test) -- never a footnote for anything
 * comprehension-critical, per rule 15's own explicit instruction for this
 * project's `low_n_flag`/`investigate_flag` machinery.
 *
 * Two variants, deliberately different visual weight (decision 0007 §7's
 * own table): `note` is the routine disclosure (low-n peer group, thin
 * sample); `alarm` is a genuine data-quality flag (`investigate_flag`
 * firing) and gets real visual weight so it doesn't collapse into the same
 * tier as a routine caveat. */
export function Callout({
  children,
  variant = 'note',
  title,
  className,
}: {
  children: ReactNode
  variant?: 'note' | 'alarm'
  title?: string
  className?: string
}) {
  const isAlarm = variant === 'alarm'
  const Icon = isAlarm ? AlertTriangle : Info
  return (
    <div
      role="note"
      className={cn(
        'flex gap-3 rounded-md border px-4 py-3 text-sm leading-relaxed',
        isAlarm
          ? 'border-caution/50 bg-caution/10 text-foreground'
          : 'border-border bg-muted/60 text-foreground/90',
        className
      )}
    >
      <Icon
        className={cn('mt-0.5 h-4 w-4 shrink-0', isAlarm ? 'text-caution' : 'text-muted-foreground')}
        aria-hidden
      />
      <div className="space-y-1">
        {title ? <p className="font-medium text-foreground">{title}</p> : null}
        <div>{children}</div>
      </div>
    </div>
  )
}

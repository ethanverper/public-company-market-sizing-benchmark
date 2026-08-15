import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A concrete worked case, visually set apart from general explanation
 * (decision 0007 §9 / rule 15). This project threads one real worked case
 * (SIC 7372 FY2025) through every section rather than inventing a
 * different example per section. */
export function Example({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg border border-border bg-card p-4', className)}>
      <p className="mb-2 text-xs font-mono uppercase tracking-wide text-muted-foreground">Worked example — {title}</p>
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  )
}

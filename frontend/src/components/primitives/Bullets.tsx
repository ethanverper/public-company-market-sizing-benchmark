import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Any enumerable set of points -- never a paragraph listing three things
 * with commas (decision 0007 §9 / project-standards rule 15). */
export function Bullets({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <ul className={cn('space-y-2', className)}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-foreground/90">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary/70" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

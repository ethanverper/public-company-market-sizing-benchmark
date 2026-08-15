import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** One-sentence "so what," first line of any section with more than ~3
 * sentences of explanatory content (decision 0007 §9 / project-standards
 * rule 15). */
export function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-lg md:text-xl leading-snug text-foreground font-medium', className)}>{children}</p>
}

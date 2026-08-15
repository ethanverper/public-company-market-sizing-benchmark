import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto max-w-6xl px-4 py-10 md:py-14', className)}>{children}</div>
}

export function PageHeading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="mb-10 max-w-3xl space-y-3">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
      <h1 className="font-serif text-3xl md:text-4xl text-foreground">{title}</h1>
      {lead ? <p className="text-base md:text-lg text-muted-foreground leading-relaxed">{lead}</p> : null}
    </div>
  )
}

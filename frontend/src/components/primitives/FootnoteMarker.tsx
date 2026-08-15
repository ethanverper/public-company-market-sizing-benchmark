import type { ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** Genuinely optional depth -- a citation, a cross-reference to a decision
 * doc -- gated behind a click, per decision 0007 §9 / rule 15's
 * callout-vs-footnote test: use this only when skipping it would NOT leave
 * a reader with a wrong mental model of the main claim. */
export function FootnoteMarker({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-border text-[10px] font-mono text-muted-foreground align-super hover:border-primary hover:text-primary transition-colors"
          aria-label={label}
        >
          i
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm leading-relaxed font-sans">{children}</PopoverContent>
    </Popover>
  )
}

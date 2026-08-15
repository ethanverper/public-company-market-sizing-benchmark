import { useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { cn } from '@/lib/utils'
import type { SicCodeOption } from '@/lib/api'

/** Rule 2's constrained-input control -- a searchable combobox, never free
 * text, over the real EDGAR-discovered SIC universe. An invalid value
 * structurally cannot reach the backend: only options present in `options`
 * (itself sourced from `GET /api/sic-codes`) render as selectable. */
export function SicCombobox({
  options,
  value,
  onChange,
  loading,
}: {
  options: SicCodeOption[]
  value: string | null
  onChange: (sic: string) => void
  loading?: boolean
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.sic === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={loading}
          className="w-full justify-between font-mono text-sm"
        >
          {selected ? (
            <span>
              SIC {selected.sic} — {selected.sic_description}
            </span>
          ) : (
            <span className="text-muted-foreground">{loading ? 'Loading SIC universe…' : 'Select a SIC code…'}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        <Command>
          <CommandInput placeholder="Search SIC code or industry name…" className="font-sans" />
          <CommandList>
            <CommandEmpty>No matching SIC code in the known universe.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.sic}
                  value={`${o.sic} ${o.sic_description}`}
                  onSelect={() => {
                    onChange(o.sic)
                    setOpen(false)
                  }}
                >
                  <Check className={cn('mr-2 h-4 w-4', value === o.sic ? 'opacity-100' : 'opacity-0')} />
                  <div className="flex flex-col">
                    <span className="font-mono text-sm">
                      SIC {o.sic} — {o.sic_description}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {o.known_filer_count} known filers discovered · {o.resolved_filer_count} with resolved financials
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

// Real, disclosed Apple XBRL revenue-tag lineage (decision 0003): three
// tags across FY2007-2025 (19 fiscal years, the same span
// test_tag_normalization_resolves_real_apple_revenue_history asserts
// against live data) -- SalesRevenueNet (through FY2015) -> Revenues
// (FY2016, the transition year) -> RevenueFromContractWithCustomerExcludingAssessedTax
// (FY2017+, the ASC 606 standard). A naive lookup pinned to any one tag
// resolves only the years that tag was actually in use.
const FISCAL_YEARS = Array.from({ length: 19 }, (_, i) => 2007 + i) // 2007..2025

function tagForYear(year: number): 'SalesRevenueNet' | 'Revenues' | 'RevenueFromContractWithCustomerExcludingAssessedTax' {
  if (year <= 2015) return 'SalesRevenueNet'
  if (year === 2016) return 'Revenues'
  return 'RevenueFromContractWithCustomerExcludingAssessedTax'
}

function YearGrid({ resolvesYear }: { resolvesYear: (year: number) => boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {FISCAL_YEARS.map((year) => {
        const resolved = resolvesYear(year)
        return (
          <div
            key={year}
            className={cn(
              'flex flex-col items-center gap-0.5 rounded-md border px-2 py-1.5 font-mono text-[10px]',
              resolved ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-border bg-muted/50 text-muted-foreground'
            )}
          >
            {resolved ? <Check className="h-3 w-3 text-primary" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
            FY{year}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Real, concrete comparison (not a slider -- the mechanism here is which
 * years resolve, not a continuous quantity): a naive lookup pinned to one
 * XBRL tag vs. this project's real per-period fallback resolver
 * (collectors/common/.../xbrl_concepts.py), applied to Apple's own real,
 * disclosed 3-tag revenue-tagging history (decision 0003).
 */
export function TagResolutionCompare() {
  return (
    <Tabs defaultValue="naive">
      <TabsList>
        <TabsTrigger value="naive">Naive single-tag lookup</TabsTrigger>
        <TabsTrigger value="resolver">Real fallback resolver</TabsTrigger>
      </TabsList>

      <TabsContent value="naive" className="space-y-3 mt-4">
        <p className="text-sm text-foreground/90">
          A lookup pinned to <span className="font-mono text-xs">SalesRevenueNet</span> alone (the tag Apple used
          first) resolves 9 of 19 real fiscal years, then goes silent the moment Apple's own tagging moves on —
          not a small gap.
        </p>
        <YearGrid resolvesYear={(year) => tagForYear(year) === 'SalesRevenueNet'} />
      </TabsContent>

      <TabsContent value="resolver" className="space-y-3 mt-4">
        <p className="text-sm text-foreground/90">
          The real resolver walks an ordered candidate list <em>per fiscal period</em>, not once per company — it
          resolves all 19 real fiscal years, correctly following Apple's own tag switch each time it happens.
        </p>
        <YearGrid resolvesYear={() => true} />
      </TabsContent>
    </Tabs>
  )
}

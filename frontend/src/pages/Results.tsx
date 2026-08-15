import { useSearchParams } from 'react-router-dom'
import { Share2, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TamSection } from '@/components/results/TamSection'
import { InterpretationSection } from '@/components/results/InterpretationSection'
import { BenchmarkSection } from '@/components/results/BenchmarkSection'
import { api, DEFAULT_SIC } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'

export function Results() {
  const [params] = useSearchParams()
  const sic = params.get('sic') ?? DEFAULT_SIC

  const tam = useFetch(() => api.tam(sic), [sic])
  const history = useFetch(() => api.tamHistory(sic), [sic])
  const benchmark = useFetch(() => api.benchmark(sic), [sic])
  const interpretation = useFetch(
    () => api.interpretation(sic, tam.data?.fiscal_year),
    [sic, tam.data?.fiscal_year]
  )

  const handleShare = async () => {
    await navigator.clipboard.writeText(window.location.href)
    toast('Link copied', { description: 'This exact SIC/fiscal-year result is now on your clipboard.' })
  }

  if (tam.error) {
    return (
      <PageContainer>
        <div className="max-w-lg rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <p className="font-serif text-xl text-foreground">SIC {sic} isn't in the known universe</p>
          <p className="mt-2 text-sm text-muted-foreground">{tam.error}</p>
          <Button asChild className="mt-4">
            <a href="/inputs">Choose a real SIC code →</a>
          </Button>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Results · SIC {sic}
          </p>
          <h1 className="font-serif text-3xl md:text-4xl text-foreground">
            {tam.data?.sic_description ?? (tam.loading ? <Skeleton className="inline-block h-9 w-64 align-middle" /> : sic)}
          </h1>
          {tam.data && (
            <p className="mt-1 text-sm text-muted-foreground">
              Fiscal year {tam.data.fiscal_year} · Census vintage {tam.data.census_vintage_year ?? '—'} · computed
              from live SEC EDGAR/XBRL + BLS/Census data via Phases 5-6's dbt marts.
            </p>
          )}
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="mr-1.5 h-4 w-4" /> Share
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" /> Export / Print
          </Button>
        </div>
      </div>

      <section className="space-y-6">
        <h2 className="font-serif text-2xl text-foreground">Market Sizing</h2>
        {tam.loading || !tam.data ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <TamSection tam={tam.data} history={history.data ?? []} />
        )}
      </section>

      <section className="mt-14 space-y-4 rounded-xl border border-primary/20 bg-primary/[0.03] p-6">
        <h2 className="font-serif text-2xl text-foreground">Interpretation &amp; Key Takeaways</h2>
        <InterpretationSection data={interpretation.data} loading={interpretation.loading} />
      </section>

      <section className="mt-14 space-y-6">
        <div>
          <h2 className="font-serif text-2xl text-foreground">Competitive Benchmarking</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Every matched comp placed against peer median/quartile across nine ratios. Quartile shading is a single
            navy hue, light to dark -- a statistical placement, never a good/bad judgment.
          </p>
        </div>
        {benchmark.loading || !benchmark.data ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <BenchmarkSection data={benchmark.data} />
        )}
      </section>
    </PageContainer>
  )
}

import { Link } from 'react-router-dom'
import { ArrowRight, TrendingUp, Scale, ShieldQuestion } from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import { RangeBracket } from '@/components/primitives/RangeBracket'
import { ConfidenceChip } from '@/components/primitives/ConfidenceChip'
import { PeerDistributionStrip } from '@/components/primitives/PeerDistributionStrip'
import { Callout } from '@/components/primitives/Callout'
import { Skeleton } from '@/components/ui/skeleton'
import { api, DEFAULT_SIC } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { formatUsdCompact } from '@/lib/format'

const CONCEPTS = [
  {
    icon: TrendingUp,
    title: 'Market Sizing',
    body: 'A two-lens TAM: public-filer revenue aggregate cross-checked against a BLS/Census total-industry baseline.',
  },
  {
    icon: Scale,
    title: 'Competitive Benchmarking',
    body: 'Every public comp placed against peer median/quartile across nine ratios spanning growth, margin, cost intensity, and balance-sheet health.',
  },
  {
    icon: ShieldQuestion,
    title: 'Defensibility & Limitations',
    body: 'A stated confidence tier and sample-coverage ratio -- how much of the known filer universe this estimate actually resolved.',
  },
]

export function Overview() {
  const tam = useFetch(() => api.tam(DEFAULT_SIC), [])
  const benchmark = useFetch(() => api.benchmark(DEFAULT_SIC), [])

  const grossMarginRows =
    benchmark.data?.peer_benchmark.filter((r) => r.metric_name === 'gross_margin') ?? []

  return (
    <PageContainer>
      {/* 1. Mechanism statement -- rule 14, literal, not a mission statement. */}
      <div className="max-w-3xl space-y-4">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Public Company · Market Sizing &amp; Benchmark
        </p>
        <h1 className="font-serif text-4xl md:text-5xl leading-tight text-foreground">
          Pick a SIC or NAICS code. Get a defensible TAM range and a peer-benchmarking table.
        </h1>
        <p className="text-lg text-muted-foreground leading-relaxed">
          Computed live from SEC EDGAR/XBRL and BLS/Census data — no analyst seat required.
        </p>
      </div>

      {/* 2. The one real input, named plainly -- rule 2, rule 7's sourcing note beside it. */}
      <div className="mt-8 flex flex-col gap-2 rounded-lg border border-border bg-card p-4 max-w-xl">
        <p className="text-sm font-medium text-foreground">The one real input: an industry code</p>
        <p className="text-sm text-muted-foreground">
          Constrained to the real SIC codes this pipeline has discovered in SEC EDGAR's own filer index
          (<code className="font-mono text-xs">stg_edgar__sic_index</code>) — never free text. See{' '}
          <Link to="/inputs" className="text-primary underline underline-offset-2">
            Inputs
          </Link>{' '}
          for the full selector and its sourcing note.
        </p>
      </div>

      {/* 3. Core-concepts row -- exactly 3 chips, mirroring decision 0002's MECE issue tree 1:1. */}
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {CONCEPTS.map((c) => (
          <div key={c.title} className="rounded-lg border border-border bg-card p-4">
            <c.icon className="h-5 w-5 text-primary" aria-hidden />
            <p className="mt-3 font-serif text-lg text-foreground">{c.title}</p>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{c.body}</p>
          </div>
        ))}
      </div>

      {/* 4. Real result preview -- SIC 7372's real, hand-verified FY2025 result. */}
      <div className="mt-10 rounded-xl border border-border bg-card p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            SIC 7372 · Services-Prepackaged Software · FY{tam.data?.fiscal_year ?? '—'}
          </p>
          {tam.data && <ConfidenceChip tier={tam.data.confidence_tier} />}
        </div>

        <div className="mt-4">
          {tam.loading || !tam.data ? (
            <Skeleton className="h-16 w-72" />
          ) : (
            <RangeBracket
              low={tam.data.tam_low}
              high={tam.data.tam_high}
              format={formatUsdCompact}
              lowLabel="Public-filer aggregate (Lens 1)"
              highLabel="Total industry, Census (Lens 2)"
              size="xl"
            />
          )}
        </div>

        {tam.data && (
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            {tam.data.filer_count} of {tam.data.sic_index_total_ciks} known filers resolved (
            {((tam.data.sample_coverage_ratio ?? 0) * 100).toFixed(0)}% sample coverage)
          </p>
        )}

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {grossMarginRows.map((row) => (
            <PeerDistributionStrip
              key={row.cik}
              metricName={row.metric_name}
              entityName={row.entity_name}
              value={row.metric_value}
              peerP25={row.peer_p25}
              peerMedian={row.peer_median}
              peerP75={row.peer_p75}
              peerMin={row.peer_min}
              peerMax={row.peer_max}
              quartilePosition={row.quartile_position}
              isPeerEligible={row.is_peer_eligible}
            />
          ))}
        </div>

        {grossMarginRows.some((r) => r.peer_stats_low_n) && (
          <Callout className="mt-4" title="Thin peer group">
            This gross-margin comparison reflects {grossMarginRows[0]?.peer_n ?? 0} companies, not a full peer set —
            a direct consequence of this pipeline's current sample cap. See{' '}
            <Link to="/references" className="underline underline-offset-2">
              References &amp; Formulas
            </Link>{' '}
            for the full disclosure.
          </Callout>
        )}

        {/* 5. Two distinct CTAs. */}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/results">
              See the SIC 7372 result <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/inputs">Run a different code →</Link>
          </Button>
        </div>
      </div>
    </PageContainer>
  )
}

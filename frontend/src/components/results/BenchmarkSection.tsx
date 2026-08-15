import { Callout } from '@/components/primitives/Callout'
import { PeerDistributionStrip } from '@/components/primitives/PeerDistributionStrip'
import { RangeBracket } from '@/components/primitives/RangeBracket'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { METRIC_CATEGORY_LABEL, METRIC_LABEL, formatMetricValue, formatUsdCompact } from '@/lib/format'
import type { BenchmarkResponse } from '@/lib/api'

/** decision 0007's stated per-section density split (§1): this is the ONE
 * place in the product that borrows the comps-terminal register's density
 * (tight tabular type, compact rows) rather than the editorial-memo
 * register everywhere else -- because this content is genuinely a data
 * terminal, not a memo. */
export function BenchmarkSection({ data }: { data: BenchmarkResponse }) {
  const categories = Array.from(new Set(data.peer_benchmark.map((r) => r.metric_category))).sort()

  return (
    <div className="space-y-10">
      {categories.map((category) => {
        const metrics = Array.from(
          new Set(data.peer_benchmark.filter((r) => r.metric_category === category).map((r) => r.metric_name))
        )
        const anyLowN = data.peer_benchmark.some((r) => r.metric_category === category && r.peer_stats_low_n)
        const sampleN = data.peer_benchmark.find((r) => r.metric_category === category)?.peer_n

        return (
          <section key={category} className="space-y-4">
            <h3 className="font-serif text-xl text-foreground">{METRIC_CATEGORY_LABEL[category] ?? category}</h3>

            {anyLowN && (
              <Callout title="Thin peer group">
                This category's peer comparisons reflect n={sampleN} compan{sampleN === 1 ? 'y' : 'ies'}, not a
                full peer set -- read placements as directional, not a stable industry ranking. See{' '}
                <a href="/references" className="underline underline-offset-2">
                  References &amp; Formulas
                </a>{' '}
                for why.
              </Callout>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              {metrics.map((metricName) => {
                const rows = data.peer_benchmark
                  .filter((r) => r.metric_category === category && r.metric_name === metricName)
                  .sort((a, b) => (b.metric_value ?? -Infinity) - (a.metric_value ?? -Infinity))
                const stat = data.peer_stats.find((s) => s.metric_name === metricName)
                return (
                  <div key={metricName} className="space-y-3 rounded-lg border border-border bg-card p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                        {METRIC_LABEL[metricName] ?? metricName}
                      </p>
                      {/* decision 0007 §2: the range bracket, applied to the
                          peer P25-P75 range on this metric, not just the TAM
                          headline. */}
                      {stat && stat.peer_p25 !== null && stat.peer_p75 !== null && (
                        <RangeBracket
                          low={stat.peer_p25}
                          high={stat.peer_p75}
                          format={(n) => formatMetricValue(metricName, n)}
                          size="md"
                        />
                      )}
                    </div>
                    <div className="space-y-3">
                      {rows.map((r) => (
                        <PeerDistributionStrip
                          key={`${r.cik}-${metricName}`}
                          metricName={r.metric_name}
                          entityName={r.entity_name}
                          value={r.metric_value}
                          peerP25={r.peer_p25}
                          peerMedian={r.peer_median}
                          peerP75={r.peer_p75}
                          peerMin={r.peer_min}
                          peerMax={r.peer_max}
                          quartilePosition={r.quartile_position}
                          isPeerEligible={r.is_peer_eligible}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <section className="space-y-3">
        <h3 className="font-serif text-xl text-foreground">Full company detail</h3>
        <p className="text-sm text-muted-foreground">
          Every filer in the matched comp set, real reported/derived figures, fiscal year {data.fiscal_year}.
        </p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">YoY growth</TableHead>
                <TableHead className="text-right">Gross margin</TableHead>
                <TableHead className="text-right">Op. margin</TableHead>
                <TableHead className="text-right">R&amp;D % rev.</TableHead>
                <TableHead className="text-right">Leverage D/E</TableHead>
                <TableHead className="text-right">Peer-eligible</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.companies.map((c) => (
                <TableRow key={c.cik}>
                  <TableCell className="font-medium">{c.entity_name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatUsdCompact(c.revenue)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatMetricValue('revenue_growth_yoy', c.revenue_growth_yoy)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatMetricValue('gross_margin', c.gross_margin)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatMetricValue('operating_margin', c.operating_margin)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatMetricValue('rnd_pct_revenue', c.rnd_pct_revenue)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {c.leverage_debt_to_equity !== null ? c.leverage_debt_to_equity.toFixed(2) : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <span
                      className={
                        c.meets_peer_set_criteria
                          ? 'text-assured font-medium'
                          : 'text-muted-foreground'
                      }
                    >
                      {c.meets_peer_set_criteria ? 'Yes' : 'No'}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}

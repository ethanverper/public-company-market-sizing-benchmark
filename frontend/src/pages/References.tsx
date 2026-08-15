import type { ReactNode } from 'react'
import { PageContainer, PageHeading } from '@/components/layout/PageContainer'
import { Lead } from '@/components/primitives/Lead'
import { Callout } from '@/components/primitives/Callout'
import { Example } from '@/components/primitives/Example'
import { StatHighlight } from '@/components/primitives/StatHighlight'
import { api, DEFAULT_SIC } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { formatPercent, formatUsdFull, PRIMARY_LENS_LABEL } from '@/lib/format'

function FormulaBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-2">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs leading-relaxed text-foreground">
        {children}
      </pre>
    </div>
  )
}

export function References() {
  const tam = useFetch(() => api.tam(DEFAULT_SIC), [])
  const benchmark = useFetch(() => api.benchmark(DEFAULT_SIC), [])
  const grossMargin = benchmark.data?.peer_stats.find((s) => s.metric_name === 'gross_margin')

  return (
    <PageContainer>
      <PageHeading eyebrow="References & Formulas" title="Every figure traces to a documented method" />
      <Lead className="max-w-2xl mb-8">
        Every figure on this site traces to one of three documented methods — the two-lens TAM build, the
        peer-quartile statistics, or the confidence-tier rule — never a black box.
      </Lead>

      <div className="grid gap-6 md:grid-cols-2">
        <FormulaBlock title="Public Market Coverage ratio (decision 0002 §2)">
{`coverage_ratio = lens1_public_company_revenue
                / lens2_total_industry_receipts

  >  70%   public_company_dominated
  30-70%   meaningful_private_share
  <  30%   private_company_dominated
  no lens2 data -> no_lens2_data

Flag: ratio > 100%  -> investigate_crosswalk_or_segment_mismatch
      ratio < 10% & filer_count >= 5
                     -> investigate_comp_set_too_narrow`}
        </FormulaBlock>

        <FormulaBlock title="TAM range (decision 0006 §3)">
{`tam_low  = least(lens1, lens2)
tam_high = greatest(lens1, lens2)

primary_lens (which number is "the market"):
  public_company_dominated    -> lens1_public_filer_aggregate
  meaningful_private_share    -> both_lenses_material
  private_company_dominated   -> lens2_total_industry
  no_lens2_data                -> lens1_only_no_crosscheck`}
        </FormulaBlock>

        <FormulaBlock title="Confidence tier (decision 0006 §4)">
{`sample_coverage_ratio = filer_count / sic_index_total_ciks

LOW if any of:
  investigate_flag fired
  no Lens 2 cross-check
  filer_count < 5
  sample_coverage_ratio < 0.5

HIGH only if:
  filer_count >= 5 AND
  sample_coverage_ratio >= 0.9 AND
  no investigate_flag AND
  a Lens 2 cross-check exists

MODERATE otherwise`}
        </FormulaBlock>

        <FormulaBlock title="Peer quartile placement (percentile_cont, decision 0006 §2)">
{`p25    = percentile_cont(0.25) within group (order by metric_value)
median = median(metric_value)
p75    = percentile_cont(0.75) within group (order by metric_value)

value >= p75      -> top_quartile
value >= median   -> above_median
value >= p25      -> below_median
else              -> bottom_quartile

Population: only meets_peer_set_criteria = TRUE rows`}
        </FormulaBlock>
      </div>

      <Callout className="mt-8" title="Why quartile_position is never colored red/green">
        `quartile_position` is a purely statistical placement against the peer distribution's own cut points --
        deliberately not a good/bad judgment (decision 0006 §2). Top-quartile R&amp;D intensity could mean
        aggressive strategic investment, not inefficiency; top-quartile leverage could mean growth financing, not
        distress. A diverging red-green scale would silently contradict that data-layer decision at the visual
        layer -- so this product renders quartiles as four steps of intensity on a single navy hue instead
        (decision 0007 §3/§7).
      </Callout>

      <div className="mt-10 space-y-4">
        <h2 className="font-serif text-xl text-foreground">Worked example — SIC 7372, FY{tam.data?.fiscal_year ?? '2025'}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatHighlight
            value={tam.data?.lens1_public_company_revenue ?? 0}
            format={(n) => formatUsdFull(n)}
            label="Lens 1 — public-filer aggregate"
          />
          <StatHighlight
            value={tam.data?.lens2_total_industry_receipts ?? 0}
            format={(n) => formatUsdFull(n)}
            label="Lens 2 — total industry (Census)"
          />
          <StatHighlight
            value={(tam.data?.public_market_coverage_ratio ?? 0) * 100}
            format={(n) => `${n.toFixed(2)}%`}
            label="Public Market Coverage ratio"
          />
        </div>
        {tam.data && (
          <Example title={`SIC 7372, FY${tam.data.fiscal_year}`}>
            {tam.data.filer_count} filers resolved revenue, {tam.data.sic_index_total_ciks} known in the full EDGAR
            SIC index — a {formatPercent(tam.data.sample_coverage_ratio)} sample-coverage ratio. Coverage
            interpretation lands <code className="font-mono text-xs">{tam.data.coverage_interpretation}</code>, so
            the primary lens routes to <strong>{PRIMARY_LENS_LABEL[tam.data.primary_lens]}</strong>, and{' '}
            <code className="font-mono text-xs">confidence_tier</code> lands <strong>{tam.data.confidence_tier}</strong>.
          </Example>
        )}
        {grossMargin && (
          <Example title="Gross-margin peer quartiles (n=2)">
            p25 = {grossMargin.peer_p25?.toFixed(6)} · median = {grossMargin.peer_median?.toFixed(6)} · p75 ={' '}
            {grossMargin.peer_p75?.toFixed(6)} — hand-recomputed and matched to 6 decimal places in decision 0006's
            own verification pass.
          </Example>
        )}
      </div>
    </PageContainer>
  )
}

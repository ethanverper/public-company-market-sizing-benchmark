import { Circle, CircleDashed, CircleDot } from 'lucide-react'
import { RangeBracket } from '@/components/primitives/RangeBracket'
import { ConfidenceChip } from '@/components/primitives/ConfidenceChip'
import { StatHighlight } from '@/components/primitives/StatHighlight'
import { Callout } from '@/components/primitives/Callout'
import { CoverageRatioChart } from '@/components/charts/CoverageRatioChart'
import { COVERAGE_LABEL, PRIMARY_LENS_LABEL, formatUsdCompact } from '@/lib/format'
import type { TamEstimate } from '@/lib/api'

const COVERAGE_ICON: Record<string, typeof Circle> = {
  public_company_dominated: CircleDot,
  meaningful_private_share: Circle,
  private_company_dominated: CircleDashed,
  no_lens2_data: CircleDashed,
}

export function TamSection({ tam, history }: { tam: TamEstimate; history: TamEstimate[] }) {
  const CoverageIcon = COVERAGE_ICON[tam.coverage_interpretation] ?? Circle

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ConfidenceChip tier={tam.confidence_tier} />
        {/* Coverage-interpretation bands: plain neutral-ink icon+label,
            NEVER colored -- decision 0007 §3: describes data availability,
            not performance, so it must not read as a red/negative signal. */}
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 font-mono text-xs text-muted-foreground">
          <CoverageIcon className="h-3.5 w-3.5" aria-hidden />
          {COVERAGE_LABEL[tam.coverage_interpretation] ?? tam.coverage_interpretation}
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          Primary lens: {PRIMARY_LENS_LABEL[tam.primary_lens] ?? tam.primary_lens}
        </span>
      </div>

      <RangeBracket
        low={tam.tam_low}
        high={tam.tam_high}
        format={formatUsdCompact}
        lowLabel="Lens 1 — Public-filer aggregate"
        highLabel="Lens 2 — Total industry (Census)"
        size="xl"
      />

      <div className="grid gap-6 sm:grid-cols-3">
        <StatHighlight
          value={tam.filer_count}
          format={(n) => n.toFixed(0)}
          label={`of ${tam.sic_index_total_ciks ?? '?'} known filers resolved`}
          size="sm"
        />
        <StatHighlight
          value={(tam.sample_coverage_ratio ?? 0) * 100}
          format={(n) => `${n.toFixed(0)}%`}
          label="Sample coverage ratio"
          size="sm"
        />
        <StatHighlight
          value={(tam.public_market_coverage_ratio ?? 0) * 100}
          format={(n) => `${n.toFixed(2)}%`}
          label="Public Market Coverage ratio"
          size="sm"
        />
      </div>

      {tam.flagged_for_investigation && (
        <Callout variant="alarm" title="Flagged for investigation">
          <code className="font-mono text-xs">{tam.investigate_flag}</code> — this coverage ratio sits outside
          decision 0002's expected band (crosswalk/segment mismatch, or a comp set too narrow to trust). Read this
          fiscal year's TAM range with extra caution.
        </Callout>
      )}
      {tam.thin_filer_count && !tam.flagged_for_investigation && (
        <Callout title="Thin filer count">
          Only {tam.filer_count} filers resolved revenue for FY{tam.fiscal_year} -- below the 5-filer bar this
          project treats as a reliable sample.
        </Callout>
      )}

      <div className="rounded-lg border border-border bg-card p-4">
        <p className="mb-1 text-sm font-medium text-foreground">Public Market Coverage ratio, by fiscal year</p>
        <p className="mb-3 text-xs text-muted-foreground">
          Lens 1 ÷ Lens 2, every fiscal year this pipeline has computed for SIC {tam.sic}. Dashed lines mark decision
          0002's 30%/70% interpretation bands.
        </p>
        <CoverageRatioChart data={history} />
      </div>
    </div>
  )
}

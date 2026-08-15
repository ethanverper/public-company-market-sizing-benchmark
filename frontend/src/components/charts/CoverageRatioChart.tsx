import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TamEstimate } from '@/lib/api'

interface TooltipPayloadItem {
  payload: TamEstimate
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayloadItem[] }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md font-sans">
      <p className="font-mono text-[11px] text-muted-foreground">FY{row.fiscal_year}</p>
      <p className="mt-1 font-mono text-sm font-medium text-foreground">
        {((row.public_market_coverage_ratio ?? 0) * 100).toFixed(2)}% public market coverage
      </p>
      <p className="mt-1 text-muted-foreground">
        {row.filer_count} filer{row.filer_count === 1 ? '' : 's'} · {row.coverage_interpretation.replaceAll('_', ' ')}
      </p>
      {row.investigate_flag && <p className="mt-1 text-caution">{row.investigate_flag.replaceAll('_', ' ')}</p>}
    </div>
  )
}

/** A single-series magnitude/trend chart (dataviz skill: "job -> form" --
 * a one-line trend needs no legend box, one hue). Shows
 * `public_market_coverage_ratio` (Lens 1 / Lens 2) across every fiscal
 * year `mart_tam_estimate` carries for this SIC -- the real, live shape of
 * decision 0002's "not meant to converge" coverage story over time, not
 * just the single most-recent-year snapshot the RangeBracket headline
 * shows. */
export function CoverageRatioChart({ data }: { data: TamEstimate[] }) {
  const rows = data
    .filter((d) => d.public_market_coverage_ratio !== null)
    .map((d) => ({ ...d, coverage_pct: (d.public_market_coverage_ratio ?? 0) * 100 }))

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="coverageFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="fiscal_year"
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'IBM Plex Mono, monospace' }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: 'IBM Plex Mono, monospace' }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <ReferenceLine y={30} stroke="var(--caution)" strokeDasharray="3 3" strokeWidth={1} />
          <ReferenceLine y={70} stroke="var(--assured)" strokeDasharray="3 3" strokeWidth={1} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--muted-foreground)', strokeWidth: 1 }} />
          <Area
            type="monotone"
            dataKey="coverage_pct"
            stroke="var(--primary)"
            strokeWidth={2}
            fill="url(#coverageFill)"
            dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 2, stroke: 'var(--card)' }}
            activeDot={{ r: 5, fill: 'var(--primary)', strokeWidth: 2, stroke: 'var(--card)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

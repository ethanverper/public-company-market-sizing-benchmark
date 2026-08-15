import { useState } from 'react'
import { classifyQuartilePosition } from '@/lib/quartile-math'
import { PeerDistributionStrip } from '@/components/primitives/PeerDistributionStrip'
import { QUARTILE_LABEL } from '@/lib/format'

// Real, hand-verified SIC 7372 FY2025 gross-margin peer cut points and the
// two real peer-eligible companies (decision 0006's verification section,
// matched to mart_peer_benchmark_stats to 6 decimal places).
const P25 = 0.376504
const MEDIAN = 0.414306
const P75 = 0.452107
const PEER_MIN = 0.338703 // 3D Systems
const PEER_MAX = 0.489908 // ACI Worldwide

/**
 * Predict-then-reveal interactive check (project-standards rule 5): the
 * reader drags a hypothetical gross-margin value and watches the real
 * classifyQuartilePosition() logic (the same case statement
 * mart_comp_peer_benchmark.sql computes in dbt) place it live against SIC
 * 7372 FY2025's real n=2 peer cut points -- then can jump straight to
 * either real company's own value.
 */
export function QuartilePositionExplorer() {
  const [pct, setPct] = useState(41.4)
  const value = pct / 100
  const position = classifyQuartilePosition(value, P25, MEDIAN, P75)

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
            Try it — a hypothetical gross margin, real SIC 7372 FY2025 peer group
          </div>
          <p className="text-xs text-muted-foreground mt-1 max-w-md">
            Real cut points: p25={(P25 * 100).toFixed(2)}%, median={(MEDIAN * 100).toFixed(2)}%, p75=
            {(P75 * 100).toFixed(2)}% (n=2 — hand-verified to 6 decimal places in decision 0006).
          </p>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-mono tabular-nums text-lg font-medium text-foreground">{pct.toFixed(1)}%</span>
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{QUARTILE_LABEL[position]}</span>
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={70}
        step={0.1}
        value={pct}
        onChange={(e) => setPct(Number(e.target.value))}
        className="w-full accent-primary"
        aria-label="Hypothetical gross margin, percent"
      />

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setPct(48.99)}
          className="text-xs font-mono text-primary underline underline-offset-2 hover:text-primary/80 active:scale-[0.98] transition-transform"
        >
          Reveal ACI Worldwide → 48.99%
        </button>
        <button
          type="button"
          onClick={() => setPct(33.87)}
          className="text-xs font-mono text-primary underline underline-offset-2 hover:text-primary/80 active:scale-[0.98] transition-transform"
        >
          Reveal 3D Systems → 33.87%
        </button>
      </div>

      <PeerDistributionStrip
        metricName="gross_margin"
        entityName="Your hypothetical value"
        value={value}
        peerP25={P25}
        peerMedian={MEDIAN}
        peerP75={P75}
        peerMin={PEER_MIN}
        peerMax={PEER_MAX}
        quartilePosition={position}
        isPeerEligible
      />
    </div>
  )
}

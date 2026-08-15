import { useState } from 'react'
import { classifyCoverageRatio } from '@/lib/coverage-bands'
import { Callout } from '@/components/primitives/Callout'
import { COVERAGE_LABEL } from '@/lib/format'

// The real SIC 7372 FY2025 Public Market Coverage ratio (decision 0006):
// lens1 $2,146,684,000 / lens2 $276,234,048,000.
const REAL_RATIO = 2146684000 / 276234048000 // 0.0077709...
const REAL_FILER_COUNT = 3

/**
 * Predict-then-reveal interactive check (project-standards rule 5): the
 * reader drags a hypothetical Public Market Coverage ratio and watches the
 * real classifyCoverageRatio() logic (frontend/src/lib/coverage-bands.ts,
 * the same case statement transform/models/marts/mart_market_sizing.sql
 * computes in dbt) band it live -- then can jump straight to SIC 7372's own
 * real ~0.78% ratio to see why this project's real live data lands
 * private_company_dominated, not the other two bands.
 */
export function CoverageRatioExplorer() {
  const [pct, setPct] = useState(50)
  const [filerCount, setFilerCount] = useState(REAL_FILER_COUNT)
  const ratio = pct / 100
  const { interpretation, investigateFlag } = classifyCoverageRatio(ratio, filerCount)
  const revealedReal = Math.abs(pct - REAL_RATIO * 100) < 0.05 && filerCount === REAL_FILER_COUNT

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
            Try it — a hypothetical Public Market Coverage ratio
          </div>
          <p className="text-xs text-muted-foreground mt-1 max-w-md">
            Lens 1 (public-filer revenue) ÷ Lens 2 (Census total-industry receipts) — drag to any hypothetical
            ratio and filer count, and see which band and investigate flag it produces.
          </p>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-mono tabular-nums text-lg font-medium text-foreground">{(ratio * 100).toFixed(2)}%</span>
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">coverage ratio</span>
        </div>
      </div>

      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={120}
          step={0.1}
          value={pct}
          onChange={(e) => setPct(Number(e.target.value))}
          className="w-full accent-primary"
          aria-label="Hypothetical Public Market Coverage ratio, percent"
        />
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-muted-foreground">0%</span>
          <span className="text-foreground font-medium">{COVERAGE_LABEL[interpretation]}</span>
          <span className="text-muted-foreground">120%</span>
        </div>
      </div>

      <div className="space-y-1">
        <input
          type="range"
          min={1}
          max={20}
          step={1}
          value={filerCount}
          onChange={(e) => setFilerCount(Number(e.target.value))}
          className="w-full accent-primary"
          aria-label="Hypothetical filer count"
        />
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-muted-foreground">1 filer</span>
          <span className="text-foreground font-medium">{filerCount} filer{filerCount === 1 ? '' : 's'}</span>
          <span className="text-muted-foreground">20 filers</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          setPct(Number((REAL_RATIO * 100).toFixed(2)))
          setFilerCount(REAL_FILER_COUNT)
        }}
        className="text-xs font-mono text-primary underline underline-offset-2 hover:text-primary/80 active:scale-[0.98] transition-transform"
      >
        Reveal SIC 7372's real ratio → {(REAL_RATIO * 100).toFixed(2)}% ({REAL_FILER_COUNT} filers)
      </button>

      {investigateFlag && (
        <Callout variant="alarm" title="Investigate flag would fire">
          {investigateFlag === 'investigate_crosswalk_or_segment_mismatch'
            ? 'A ratio over 100% means the crosswalk or segment classification is probably wrong — Lens 1 (a strict subset of Lens 2, by construction) cannot legitimately exceed the government total it is a subset of.'
            : 'A ratio under 10% with 5 or more filers means the comp set is probably too narrow, not that the industry is genuinely this thin.'}
        </Callout>
      )}

      {revealedReal && (
        <Callout>
          This is the real state: SIC 7372's 3 resolved FY2025 filers evidence just $2.1B of the $276.2B Census
          measures for the whole industry — well under the 30% floor, so this industry classifies{' '}
          <span className="font-mono">private_company_dominated</span>. Because only 3 filers (below the 5-filer
          bar) drive that number, the "comp set too narrow" flag does <em>not</em> fire here even though the ratio
          itself is under 10% — try raising the filer slider above 5 to see it fire on the same ratio.
        </Callout>
      )}
    </div>
  )
}

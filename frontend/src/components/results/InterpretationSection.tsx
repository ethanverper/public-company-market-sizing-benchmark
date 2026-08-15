import { Lead } from '@/components/primitives/Lead'
import { Bullets } from '@/components/primitives/Bullets'
import { Callout } from '@/components/primitives/Callout'
import { Skeleton } from '@/components/ui/skeleton'
import type { InterpretationResponse } from '@/lib/api'

/** Rule 9a's "Interpretation & Key Takeaways" section -- required,
 * visually prominent, but this project's Phase 8 build owns only the
 * shell (route + layout), not the narrative content: per
 * `docs/roadmap.md`'s Phase 9 entry and `docs/decisions/0007-...md` §9's
 * explicit ownership note, `strategy-consultant` authors this content in
 * Phase 9. See `app/content/interpretation.py` for the exact handoff
 * mechanism this component reads from (`GET /api/interpretation`). */
export function InterpretationSection({
  data,
  loading,
}: {
  data: InterpretationResponse | null
  loading: boolean
}) {
  if (loading || !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (data.status === 'pending_phase_9') {
    return (
      <div className="space-y-4">
        <Lead>
          The answer-first narrative for this result — a governing thought tying market size and competitive
          position together, plus three action-titled findings — is authored by <code className="font-mono text-sm">strategy-consultant</code>{' '}
          in Phase 9 of this project's roadmap.
        </Lead>
        <Callout title="Pending Phase 9" variant="note">
          This section reads from <code className="font-mono text-xs">GET /api/interpretation?sic={data.sic}&amp;fiscal_year=
          {data.fiscal_year}</code>. Once <code className="font-mono text-xs">app/content/interpretation.py</code>'s{' '}
          <code className="font-mono text-xs">DELIVERABLES</code> registry gets an entry for this sic/fiscal_year,
          the real MBB-style deliverable (Situation → Question → Governing Thought, three action-titled sections,
          key takeaways) renders here automatically — no frontend change required. Every real number below (the TAM
          range, the benchmarking table) is already live; only its narrative interpretation is pending.
        </Callout>
        {/* The shape Phase 9's real content will fill, shown structurally so the
            slot is unmistakable rather than an empty gap in the page. */}
        <div className="grid gap-3 opacity-50 pointer-events-none select-none" aria-hidden>
          {['Situation', 'Question', 'Governing Thought'].map((label) => (
            <div key={label} className="rounded-md border border-dashed border-border p-3">
              <p className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
              <div className="mt-2 h-3 w-3/4 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Governing thought</p>
        <Lead>{data.governing_thought}</Lead>
      </div>
      {[data.market_size_finding, data.competitive_position_finding, data.methodology_confidence_finding].map(
        (finding) => (
          <div key={finding.action_title} className="space-y-2">
            <h3 className="font-serif text-lg text-foreground">{finding.action_title}</h3>
            <Bullets items={finding.body} />
          </div>
        )
      )}
      {data.key_takeaways.length > 0 && (
        <Callout title="Key takeaways">
          <Bullets items={data.key_takeaways} />
        </Callout>
      )}
      <p className="font-mono text-[11px] text-muted-foreground">Authored by {data.author}</p>
    </div>
  )
}

import { cn } from '@/lib/utils'

type Branch = {
  id: string
  label: string
  question: string
  leaves: string[]
}

// This project's real MECE issue tree (decision 0002 §1) -- three branches,
// not two, because a genuinely defensible answer also requires an explicit
// account of how much to trust it (branch C), which most first-pass framings
// drop entirely.
const BRANCHES: Branch[] = [
  {
    id: 'A',
    label: 'A. Market Sizing',
    question: 'How large is this industry, and how is that bounded?',
    leaves: [
      'A1. What is "the market" bounded to?',
      'A2. What does the top-down government baseline say?',
      'A3. What does the bottom-up public-comp aggregate say?',
      'A4. How do A2/A3 reconcile, and what range/confidence results?',
    ],
  },
  {
    id: 'B',
    label: 'B. Competitive Benchmarking',
    question: 'How do the named public comps compare to each other?',
    leaves: [
      'B1. Who belongs in the comp set, and who is validly excluded?',
      'B2. On which financial dimensions do comps get compared, and why?',
      'B3. Where does each comp stand vs. peer median/quartile?',
      'B4. Which comps/dimensions are genuine outliers, and what does that imply?',
    ],
  },
  {
    id: 'C',
    label: 'C. Defensibility & Limitations',
    question: 'How much should the reader trust A and B?',
    leaves: [
      'C1. Where does precision genuinely end?',
      'C2. What confidence/precision language is used for the headline TAM?',
      'C3. What is out of scope by design?',
    ],
  },
]

/**
 * A real, componentized visual tree (rule 5: "not paragraph prose") for
 * decision 0002's actual MECE issue tree -- the root question at top,
 * fanning into the three real, non-overlapping branches this project was
 * built to answer, each with its real leaf-level questions. Built with
 * plain bordered boxes (matching this project's existing non-SVG primitive
 * style -- PeerDistributionStrip is CSS, not SVG) rather than a separate
 * diagramming dependency.
 */
export function IssueTreeDiagram() {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/40 bg-primary/5 px-4 py-3 text-center">
        <p className="text-xs font-mono uppercase tracking-wide text-muted-foreground mb-1">Root question</p>
        <p className="text-sm font-medium text-foreground">
          What is the defensible market-sizing-and-benchmarking answer for industry code X?
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {BRANCHES.map((branch) => (
          <div key={branch.id} className={cn('rounded-lg border border-border bg-card p-3 space-y-2')}>
            <div>
              <p className="font-mono text-xs font-semibold text-primary">{branch.label}</p>
              <p className="text-xs text-muted-foreground leading-snug mt-0.5">{branch.question}</p>
            </div>
            <ul className="space-y-1 border-t border-border pt-2">
              {branch.leaves.map((leaf) => (
                <li key={leaf} className="flex gap-1.5 text-[11px] leading-snug text-foreground/80">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" aria-hidden />
                  <span>{leaf}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-muted-foreground text-center font-mono">
        MECE check: A sizes the aggregate, B compares relative position within it, C states trust in the method —
        none overlaps another; A + B + C fully answers the root.
      </p>
    </div>
  )
}

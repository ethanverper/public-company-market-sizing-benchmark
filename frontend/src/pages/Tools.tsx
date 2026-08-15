import { PageContainer, PageHeading } from '@/components/layout/PageContainer'
import { Lead } from '@/components/primitives/Lead'
import { Bullets } from '@/components/primitives/Bullets'

interface ToolEntry {
  name: string
  usage: string
}

const GROUPS: { category: string; entries: ToolEntry[] }[] = [
  {
    category: 'Data ingestion',
    entries: [
      {
        name: 'SEC EDGAR/XBRL — company-facts + frames API',
        usage:
          'No API key, only a compliant User-Agent per SEC fair-access policy. A real tag-normalization fallback hierarchy (segment revenue → total-company revenue → exclude) resolves 809 XBRL facts across 25 filers for SIC 7372 (Phase 3).',
      },
      {
        name: 'BLS QCEW (Quarterly Census of Employment and Wages)',
        usage: 'Establishment-count/wage context for Lens 2 (Phase 3) — genuinely no key required, discovered live while building the collector.',
      },
      {
        name: 'U.S. Census Bureau Economic Census API',
        usage: "Total-industry receipts baseline (Lens 2's headline source), NAICS 511210, 2017 vintage — the government cross-check Lens 1 is measured against (Phase 3).",
      },
    ],
  },
  {
    category: 'Orchestration',
    entries: [
      {
        name: 'Apache Airflow',
        usage:
          'Two DAGs (EDGAR weekly, BLS/Census monthly) matched to each source’s real filing/release cadence, with retry/backoff bounded to respect SEC’s fair-access policy (Phase 4).',
      },
    ],
  },
  {
    category: 'Transformation',
    entries: [
      {
        name: 'dbt (dbt-snowflake)',
        usage:
          '13 models across staging → intermediate → marts: the real SIC↔NAICS crosswalk seed (1,768 rows, official Census concordance), the two-lens TAM build, peer-benchmark statistics, and the confidence-tier rule (Phases 5-6).',
      },
      {
        name: 'Snowflake',
        usage:
          'MARKET_SIZING_DB — a dedicated database/role/service-user (least-privilege, Phase 1), holding raw landings and every dbt mart this dashboard reads.',
      },
    ],
  },
  {
    category: 'Backend',
    entries: [
      {
        name: 'FastAPI',
        usage:
          'A pure-JSON API (app/) reading Phases 5-6’s already-materialized marts via plain SELECTs -- no dbt run per request (Phase 8, decision 0008).',
      },
      {
        name: 'Pydantic',
        usage: 'Typed response contracts (app/api/schemas.py) matching the mart column names 1:1, so a number on screen traces directly to the SQL that computed it.',
      },
    ],
  },
  {
    category: 'Frontend',
    entries: [
      {
        name: 'React + Vite + TypeScript',
        usage: 'This dashboard’s entire client (frontend/) -- the team’s now-standard stack (project-standards rule 4), reused for the third time across the Cowork OS portfolio.',
      },
      {
        name: 'Tailwind CSS + shadcn/ui (Radix primitives)',
        usage: 'Every structural component -- Tabs, Card, Badge, Popover, Command (the SIC combobox), Table -- built on real accessible primitives, not hand-rolled CSS.',
      },
      {
        name: 'Recharts',
        usage: 'The Public Market Coverage ratio trend chart -- a real interactive line/area chart with crosshair tooltip, not a static image.',
      },
      {
        name: 'GSAP',
        usage:
          'The RangeBracket bracket-open + count-up animation, the ConfidenceChip mount stamp, and the PeerDistributionStrip reveal -- this identity’s signature motion language (decision 0007 §5), all respecting prefers-reduced-motion.',
      },
      {
        name: 'Source Serif 4 / Public Sans / IBM Plex Mono',
        usage:
          'Self-hosted via @fontsource -- Public Sans specifically because it’s the U.S. GSA’s own civic-data typeface, paired deliberately with this project’s federal-data backbone.',
      },
    ],
  },
]

export function Tools() {
  return (
    <PageContainer>
      <PageHeading
        eyebrow="Tools & Technologies"
        title="What actually built this"
        lead="Grouped by where it sits in the pipeline, each line tied to real, verified usage in this project -- not a generic capability claim."
      />
      <div className="space-y-10">
        {GROUPS.map((group) => (
          <section key={group.category} className="space-y-3">
            <h2 className="font-serif text-xl text-foreground">{group.category}</h2>
            <Bullets
              items={group.entries.map((e) => (
                <span key={e.name}>
                  <span className="font-medium text-foreground">{e.name}</span> — {e.usage}
                </span>
              ))}
            />
          </section>
        ))}
      </div>
      <Lead className="mt-14 text-muted-foreground text-base font-normal">
        Reinforces prior data-validation and ETL experience (Pan-American Life, PSL Group's Snowflake work); XBRL tag
        normalization, TAM/SAM market-sizing methodology, and Airflow/dbt specifically were genuinely new territory
        for this build.
      </Lead>
    </PageContainer>
  )
}

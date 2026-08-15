import { Link } from 'react-router-dom'
import { PageContainer, PageHeading } from '@/components/layout/PageContainer'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Accordion } from '@/components/ui/accordion'
import { Lead } from '@/components/primitives/Lead'
import { FootnoteMarker } from '@/components/primitives/FootnoteMarker'
import { GlossaryEntry, type GlossaryTerm } from '@/components/learning/GlossaryEntry'

const METHODOLOGY_TERMS: GlossaryTerm[] = [
  {
    id: 'tam',
    term: 'TAM (Total Addressable Market)',
    plain: 'Roughly how big an entire industry is in dollar terms — the whole pie, not the slice any one company could realistically capture.',
    technical: (
      <>
        This project reports TAM only, never SAM/SOM (Serviceable Addressable/Obtainable Market) — SAM/SOM narrow
        TAM against a specific client's own geography/segment/capability reach, and this tool has no client, only
        a generic industry-code query, so narrowing would mean inventing a fictional client with no real basis.
        Built as a range (<span className="font-mono text-xs">tam_low</span>/
        <span className="font-mono text-xs">tam_high</span>), never a bare point figure.
      </>
    ),
    whereItShowsUp: (
      <>
        The <span className="font-mono text-xs">RangeBracket</span> headline on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>{' '}
        (<span className="font-mono text-xs">[ $2.1B — $276.2B ]</span> for SIC 7372 FY2025); full methodology on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        .
      </>
    ),
  },
  {
    id: 'two-lens-methodology',
    term: 'Two-lens TAM methodology (Lens 1 / Lens 2)',
    plain: 'Two independent, real ways of estimating market size, deliberately not expected to agree — a bottom-up count of public companies\' own revenue, and a top-down government total for the whole industry.',
    technical: (
      <>
        Lens 1: sum of SEC EDGAR-registered filers' revenue for the queried code. Lens 2: BLS/Census total-industry
        receipts for the crosswalked NAICS code, public and private combined. Lens 1 is a strict subset of Lens 2
        by construction, so a wide gap is the informative output, not an error to reconcile.
      </>
    ),
    whereItShowsUp: (
      <>
        <span className="font-mono text-xs">mart_market_sizing</span>/
        <span className="font-mono text-xs">mart_tam_estimate</span>; the Market Sizing card on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        .
      </>
    ),
  },
  {
    id: 'public-market-coverage-ratio',
    term: 'Public Market Coverage ratio',
    plain: 'What fraction of a whole industry\'s economic activity is actually visible through public-company disclosure — SIC 7372\'s real answer is well under 1%.',
    technical: (
      <>
        Lens 1 ÷ Lens 2, banded and interpreted: {'>'}70% public_company_dominated, 30-70% meaningful_private_share,
        {' <'}30% private_company_dominated. Flags: ratio {'>'}100% → investigate_crosswalk_or_segment_mismatch;
        ratio {'<'}10% with filer_count ≥ 5 → investigate_comp_set_too_narrow.
      </>
    ),
    whereItShowsUp: (
      <>
        The Public Market Coverage ratio trend chart on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>
        ; the interactive <span className="font-mono text-xs">CoverageRatioExplorer</span> on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        .
      </>
    ),
  },
  {
    id: 'confidence-tier',
    term: 'Confidence tier',
    plain: 'A plain low/moderate/high label on how much to trust a given TAM estimate, computed from an auditable rule — never a black-box gut call.',
    technical: (
      <>
        <span className="font-mono text-xs">low</span> if any of: an investigate flag fired, no Lens 2
        cross-check, filer_count {'<'} 5, or sample_coverage_ratio {'<'} 0.5.{' '}
        <span className="font-mono text-xs">high</span> only if filer_count ≥ 5 AND sample_coverage_ratio ≥ 0.9
        AND no investigate flag AND a Lens 2 cross-check exists. <span className="font-mono text-xs">moderate</span>{' '}
        otherwise. SIC 7372 lands <span className="font-mono text-xs">low</span> for every real fiscal year
        checked — the honest, intended output of the rule on this project's real sample, not a bug.
      </>
    ),
    whereItShowsUp: (
      <>
        The <span className="font-mono text-xs">ConfidenceChip</span> on every Results range;{' '}
        <span className="font-mono text-xs">mart_tam_estimate.confidence_tier</span>.
      </>
    ),
  },
  {
    id: 'sample-coverage-ratio',
    term: 'Sample coverage ratio',
    plain: 'A different small number from the Public Market Coverage ratio — this one measures how much of the known universe of public filers this pipeline actually resolved, not how big the dollar figure is.',
    technical: (
      <>
        filer_count (companies with resolved revenue) ÷ sic_index_total_ciks (the full known EDGAR SIC universe).
        SIC 7372 FY2025: 3 ÷ 100 = 0.03 — a direct, live, re-computable measure of the{' '}
        <span className="font-mono text-xs">EDGAR_MAX_COMPANIES=25</span> collector cap's real effect, not a
        static disclosure that goes stale once the cap is raised.
      </>
    ),
    whereItShowsUp: (
      <>
        Stated directly under the TAM headline on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>{' '}
        ("3 of 100 known filers resolved").
      </>
    ),
  },
  {
    id: 'peer-quartile-placement',
    term: 'Peer quartile placement (percentile_cont)',
    plain: 'Where one company\'s own ratio sits relative to its real peer group\'s spread — deliberately never labeled "better" or "worse," just a statistical position.',
    technical: (
      <>
        Linear-interpolation percentiles (<span className="font-mono text-xs">percentile_cont</span>) compute a
        peer group's p25/median/p75; a value ≥ p75 is{' '}
        <span className="font-mono text-xs">top_quartile</span>, ≥ median is{' '}
        <span className="font-mono text-xs">above_median</span>, ≥ p25 is{' '}
        <span className="font-mono text-xs">below_median</span>, else{' '}
        <span className="font-mono text-xs">bottom_quartile</span>. Deliberately not colored red/green — top-quartile
        R&amp;D intensity could mean aggressive investment, not inefficiency.
      </>
    ),
    whereItShowsUp: (
      <>
        <span className="font-mono text-xs">PeerDistributionStrip</span> on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>
        ; the interactive <span className="font-mono text-xs">QuartilePositionExplorer</span> on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        .
      </>
    ),
  },
  {
    id: 'peer-set-eligibility',
    term: 'Peer-set eligibility (meets_peer_set_criteria)',
    plain: 'A disclosed flag, not a hidden filter, marking which companies are stable and substantial enough to count toward a fair peer comparison.',
    technical: (
      <>
        Revenue ≥ $1M and a 10-K filed within the last 18 months. A shell filer (1606 Corp) or a stale filer (2U,
        LLC, post-Chapter-11) still gets a row in every mart — shown for context with{' '}
        <span className="font-mono text-xs">is_peer_eligible = FALSE</span>, never silently dropped or given a
        fabricated placement.
      </>
    ),
    whereItShowsUp: (
      <>
        <span className="font-mono text-xs">mart_comp_financials.meets_peer_set_criteria</span>; 1606 Corp's
        dashed, non-eligible marker on the peer-benchmarking table.
      </>
    ),
  },
  {
    id: 'mece',
    term: 'MECE (Mutually Exclusive, Collectively Exhaustive)',
    plain: 'A way of splitting a big question into smaller pieces so that nothing is covered twice and nothing is left out.',
    technical: (
      <>
        A decomposition standard: mutually exclusive means no two branches overlap; collectively exhaustive means
        the branches, together, cover the entire original question. This project's root question splits into
        exactly three MECE branches — Market Sizing, Competitive Benchmarking, Defensibility &amp; Limitations.
      </>
    ),
    whereItShowsUp: (
      <>
        The <span className="font-mono text-xs">IssueTreeDiagram</span> on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        ; the full tree in{' '}
        <span className="font-mono text-xs">docs/decisions/0002</span>.
      </>
    ),
  },
  {
    id: 'issue-tree',
    term: 'Issue tree',
    plain: 'The actual diagram a MECE decomposition produces — a root question branching into sub-questions, each of which branches further until every leaf is a concrete, answerable task.',
    technical: (
      <>
        A hierarchical decomposition used in strategy consulting to structure analysis before any data collection
        begins. This project's own tree has three top-level branches (A/B/C), each with 3-4 leaf-level questions
        that became concrete build tasks for later phases.
      </>
    ),
    whereItShowsUp: (
      <>
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        's MECE card; the full spec in <span className="font-mono text-xs">docs/decisions/0002</span> §1.
      </>
    ),
  },
  {
    id: 'pyramid-principle',
    term: 'Pyramid Principle',
    plain: 'Write the answer first, then the reasons — never build up to a conclusion at the end the way a mystery novel would.',
    technical: (
      <>
        Barbara Minto's structure for consulting communication: a governing thought (the synthesized answer) at
        the top, supported by action-titled sections (not generic headers) beneath it, backed by a MECE-organized
        appendix for full detail. Applied here to both the standalone deliverable and the in-app Interpretation
        section.
      </>
    ),
    whereItShowsUp: (
      <>
        The governing thought and three action-titled sections on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>
        's Interpretation section; the real worked example on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        .
      </>
    ),
  },
  {
    id: 'scr',
    term: 'SCR (Situation-Complication/Question-Resolution)',
    plain: 'A three-beat way to open an analysis: here\'s the agreed situation, here\'s the real question it raises, here\'s the answer.',
    technical: (
      <>
        The sentence-level companion to the Pyramid Principle — this project uses the SQR variant (Situation,
        Question, Resolution) since it answers a question rather than diagnosing a problem. Situation: agreed
        facts about the industry/comp set. Question: what the reader actually wants to know. Resolution: the
        governing thought.
      </>
    ),
    whereItShowsUp: (
      <>
        The Situation/Question/Governing Thought fields on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>
        's Interpretation section (<span className="font-mono text-xs">app/content/interpretation.py</span>).
      </>
    ),
  },
  {
    id: 'action-title',
    term: 'Action title',
    plain: 'A section heading that states the actual finding, not a generic label — the reader learns something just from reading the heading.',
    technical: (
      <>
        A Pyramid Principle convention: "SIC 7372 is a $276.2B industry per Census, but public filers account for
        just 0.8% of it" is an action title; "Market Sizing Results" is not, because it names no finding.
      </>
    ),
    whereItShowsUp: (
      <>
        Every finding heading on{' '}
        <Link to="/results" className="underline underline-offset-2 hover:text-primary">
          Results
        </Link>
        's Interpretation section.
      </>
    ),
  },
]

const XBRL_TERMS: GlossaryTerm[] = [
  {
    id: 'xbrl',
    term: 'XBRL (eXtensible Business Reporting Language)',
    plain: 'The structured, machine-readable format public companies use to tag every number in their SEC filings — revenue, expenses, assets — so software can read a 10-K without a human parsing prose.',
    technical: (
      <>
        An XML-based standard; each disclosed fact carries a taxonomy "tag" (e.g.{' '}
        <span className="font-mono text-xs">Revenues</span>) plus a fiscal period and value. The same real-world
        line item can be tagged under different taxonomy elements across companies and years — the entire reason
        this project's tag-fallback resolver exists.
      </>
    ),
    whereItShowsUp: (
      <>
        Every dollar figure on this dashboard originates as an XBRL fact ingested by{' '}
        <span className="font-mono text-xs">collectors/edgar</span>.
      </>
    ),
  },
  {
    id: 'canonical-concept-resolver',
    term: 'Canonical concept / tag-fallback resolver',
    plain: 'This project\'s own translator: it takes whichever specific XBRL tag a company happened to use in a given year and maps it to one stable, comparable line item (like "revenue") across every company and year.',
    technical: (
      <>
        For each of 12 canonical concepts, an ordered candidate-tag list is walked <em>per fiscal period</em>{' '}
        (grouped by true <span className="font-mono text-xs">(start, end)</span> dates, not SEC's own{' '}
        <span className="font-mono text-xs">fy</span> label) — the first tag with data for that specific period
        wins, correctly handling a company that switches tags mid-history.
      </>
    ),
    whereItShowsUp: (
      <>
        <span className="font-mono text-xs">collectors/common/.../xbrl_concepts.py</span>; the Apple 3-tag worked
        example on{' '}
        <Link to="/learning" className="underline underline-offset-2 hover:text-primary">
          Learning
        </Link>
        .
      </>
    ),
  },
  {
    id: 'is-resolved-primary',
    term: 'IS_RESOLVED_PRIMARY',
    plain: 'A flag marking which of possibly several observed values for the same fact is the one this project actually uses — every other observed value stays in the data, just not selected.',
    technical: (
      <>
        A boolean column on every landed XBRL fact row; <span className="font-mono text-xs">RESOLUTION_RANK</span>{' '}
        records the candidate-tag priority order alongside it. Every dbt mart downstream filters to{' '}
        <span className="font-mono text-xs">IS_RESOLVED_PRIMARY = TRUE</span> — the resolution decision happens
        once, at collection time, never re-derived in the transformation layer.
      </>
    ),
    whereItShowsUp: <span className="font-mono text-xs">RAW.EDGAR_XBRL_FACTS</span>,
  },
  {
    id: 'sic-naics-crosswalk',
    term: 'SIC ↔ NAICS crosswalk',
    plain: 'A translation table between two different U.S. government industry-classification systems — needed because EDGAR classifies companies by SIC and BLS/Census classify industries by NAICS.',
    technical: (
      <>
        The real, official Census Bureau 1987-SIC-to-1997-NAICS concordance (1,768 rows), joined against
        current-vintage (2017) 6-digit NAICS codes via a bidirectional prefix match. SIC 7372 splits into two
        partial NAICS matches; the correct one falls out of a real join against actually-collected BLS/Census
        data, not a hardcoded tie-break.
      </>
    ),
    whereItShowsUp: (
      <>
        <span className="font-mono text-xs">seeds/sic_naics_crosswalk.csv</span>;{' '}
        <span className="font-mono text-xs">stg_sic_naics_crosswalk</span>.
      </>
    ),
  },
  {
    id: '10-k-edgar-companyfacts',
    term: '10-K / EDGAR company-facts API',
    plain: "A 10-K is a public company's annual report filed with the SEC; EDGAR's company-facts API is the free, no-key-required way to pull every XBRL fact a company has ever disclosed, in one JSON call per company.",
    technical: (
      <>
        <span className="font-mono text-xs">data.sec.gov/api/xbrl/companyfacts/CIK##########.json</span>. No
        authentication — only a compliant <span className="font-mono text-xs">User-Agent</span> header per SEC's
        fair-access policy. Returns entity-total facts only, not segment-axis-tagged dimensional data.
      </>
    ),
    whereItShowsUp: <span className="font-mono text-xs">collectors/edgar</span>,
  },
]

/**
 * Glossary (project-standards rule 5 / rule 15) -- every project-specific
 * term this dashboard uses, in both registers. Content and decomposition
 * plan owned by `educator`, implemented here verbatim.
 */
export function Glossary() {
  return (
    <PageContainer>
      <PageHeading
        eyebrow="Glossary"
        title="Every term this dashboard uses, defined"
        lead="Plain language and technical, cross-referenced to where each one is actually computed — not a generic dictionary."
      />

      <div className="space-y-6">
        <Lead>
          These are the terms genuinely load-bearing in this project's own real pipeline — general finance terms
          (alpha, beta, Sharpe ratio) live in Cowork OS's portfolio-wide glossary instead, since they belong to a
          different project.{' '}
          <FootnoteMarker label="portfolio glossary">
            See <span className="font-mono">docs/glossary.md</span> at the Cowork OS repo root, and this project's
            own scoped copy at <span className="font-mono">projects/consulting/public-company-market-sizing-benchmark/docs/glossary.md</span>.
          </FootnoteMarker>
        </Lead>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-mono">Market-Sizing &amp; Benchmarking Methods</CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible>
              {METHODOLOGY_TERMS.map((entry) => (
                <GlossaryEntry key={entry.id} entry={entry} />
              ))}
            </Accordion>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-mono">XBRL &amp; SEC Data Concepts</CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible>
              {XBRL_TERMS.map((entry) => (
                <GlossaryEntry key={entry.id} entry={entry} />
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}

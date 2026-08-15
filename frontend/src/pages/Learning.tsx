import { Link } from 'react-router-dom'
import { PageContainer, PageHeading } from '@/components/layout/PageContainer'
import { Card, CardContent } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Lead } from '@/components/primitives/Lead'
import { Bullets } from '@/components/primitives/Bullets'
import { Callout } from '@/components/primitives/Callout'
import { Example } from '@/components/primitives/Example'
import { FootnoteMarker } from '@/components/primitives/FootnoteMarker'
import { RangeBracket } from '@/components/primitives/RangeBracket'
import { ConfidenceChip } from '@/components/primitives/ConfidenceChip'
import { CoverageRatioExplorer } from '@/components/learning/CoverageRatioExplorer'
import { QuartilePositionExplorer } from '@/components/learning/QuartilePositionExplorer'
import { TagResolutionCompare } from '@/components/learning/TagResolutionCompare'
import { IssueTreeDiagram } from '@/components/learning/IssueTreeDiagram'
import { formatUsdCompact } from '@/lib/format'

/**
 * Learning (project-standards rule 5 / rule 15) -- dual-register (plain
 * language + technical) walkthroughs of the four real methods this project
 * actually runs: the two-lens TAM build, XBRL tag normalization, the
 * benchmarking ratio set, and MECE/Pyramid Principle structuring itself.
 * Content and decomposition plan owned by `educator` per this phase's own
 * planning pass (see docs/decisions/0010-...md), implemented here verbatim
 * against that plan. Every number below traces to a real, already-verified
 * figure from decisions 0002/0003/0005/0006/0009 -- nothing invented to fill
 * a template gap.
 */
export function Learning() {
  return (
    <PageContainer>
      <PageHeading
        eyebrow="Learning"
        title="How this tool actually works"
        lead="Plain language first, then the precise technical definition — always grounded in this project's own already-computed SIC 7372 result, never a generic textbook example."
      />

      <div className="space-y-6">
        <Lead>
          Every range, tag, ratio, and section on this dashboard is the output of one of four real, documented
          methods — this page walks through each one using this project's own real numbers, not stand-ins.
        </Lead>

        <Bullets
          items={[
            <>
              <span className="text-foreground font-medium">Market Sizing</span> — the two-lens TAM build that
              produced <span className="font-mono text-xs">[ $2.1B — $276.2B ]</span>.
            </>,
            <>
              <span className="text-foreground font-medium">XBRL Tag Normalization</span> — the fallback resolver
              that survived Apple's own 3-tag revenue history, and two real bugs it exposed on this project's own
              data.
            </>,
            <>
              <span className="text-foreground font-medium">The Benchmarking Ratio Set</span> — nine peer-compared
              ratios and how a <span className="font-mono text-xs">top_quartile</span> label gets computed,
              judgment-free.
            </>,
            <>
              <span className="text-foreground font-medium">MECE &amp; the Pyramid Principle</span> — the actual
              issue tree that shaped this whole product, and the deliverable it produced.
            </>,
          ]}
        />

        <Accordion type="single" collapsible defaultValue="market-sizing" className="border border-border rounded-lg px-4">
          {/* Card 1 -- Market Sizing */}
          <AccordionItem value="market-sizing">
            <AccordionTrigger>
              <div className="flex items-center justify-between w-full pr-2">
                <span className="text-base font-semibold">Market Sizing — the two-lens TAM build</span>
                <span className="font-mono text-xs text-primary shrink-0 ml-3">[ $2.1B — $276.2B ]</span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-1">
                <Lead className="text-base md:text-lg">
                  TAM here isn't one estimate — it's two independently real numbers that were never supposed to
                  agree, reported as a range because the honest answer has a floor and a ceiling, not a point.
                </Lead>

                <Bullets
                  items={[
                    <>
                      <span className="font-medium text-foreground">Lens 1 — public-company aggregate</span>: sum
                      of SEC EDGAR-registered filers' revenue for the queried code —{' '}
                      <span className="font-mono text-xs">$2,146,684,000</span> across 3 resolved SIC 7372 filers,
                      FY2025.
                    </>,
                    <>
                      <span className="font-medium text-foreground">Lens 2 — government total-industry baseline</span>
                      : Census Economic Census total receipts for the crosswalked NAICS code —{' '}
                      <span className="font-mono text-xs">$276,234,048,000</span> for NAICS 511210, 2017 vintage.
                    </>,
                    <>
                      <span className="font-medium text-foreground">Public Market Coverage ratio</span> = Lens 1 ÷
                      Lens 2 = ~0.78% — interpreted, not just computed: under the 30% floor, so this industry
                      classifies <span className="font-mono text-xs">private_company_dominated</span>.
                    </>,
                    <>
                      Because Lens 1 is a strict subset of Lens 2 by construction,{' '}
                      <span className="font-mono text-xs">tam_low</span>/<span className="font-mono text-xs">tam_high</span>{' '}
                      are literally <span className="font-mono text-xs">least()</span>/
                      <span className="font-mono text-xs">greatest()</span> of the two lenses — not a synthetic
                      +/-X% pad around a single guess.
                    </>,
                  ]}
                />

                <Callout>
                  A large gap between the two lenses is not an error to reconcile — it's the informative output.
                  Lens 1 is a strict subset of Lens 2 (public filers within all industry participants) by
                  construction, so treating the gap as something to "fix" would be the actual methodological
                  mistake, not the honest result.
                </Callout>

                <Example title="Real worked example — SIC 7372, FY2025">
                  <div className="space-y-3">
                    <RangeBracket
                      low={2146684000}
                      high={276234048000}
                      format={(n) => formatUsdCompact(n)}
                      lowLabel="Lens 1 — public filers"
                      highLabel="Lens 2 — Census total industry"
                      size="md"
                    />
                    <div className="flex items-center gap-3">
                      <ConfidenceChip tier="low" />
                      <span className="text-xs text-muted-foreground">
                        3 of 100 known filers resolved — private_company_dominated → primary lens routes to Lens 2,
                        not Lens 1.
                      </span>
                    </div>
                  </div>
                </Example>

                <CoverageRatioExplorer />

                <p className="text-xs text-muted-foreground">
                  Full formula derivation:{' '}
                  <Link to="/references" className="underline underline-offset-2 hover:text-primary">
                    References &amp; Formulas
                  </Link>
                  <FootnoteMarker label="TAM methodology decisions">
                    See <span className="font-mono">docs/decisions/0002</span> (§2, the two-lens methodology spec)
                    and <span className="font-mono">docs/decisions/0006</span> (§3-4, the TAM range and confidence-tier
                    rule) for the full derivation and live verification.
                  </FootnoteMarker>
                </p>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Card 2 -- XBRL Tag Normalization */}
          <AccordionItem value="xbrl">
            <AccordionTrigger>
              <div className="flex items-center justify-between w-full pr-2">
                <span className="text-base font-semibold">XBRL Tag Normalization — the fallback resolver</span>
                <span className="font-mono text-xs text-primary shrink-0 ml-3">3 tags, 1 company, 19 years</span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-1">
                <Lead className="text-base md:text-lg">
                  Apple's own "revenue" line has used three different XBRL tags since 2007 — a naive single-tag
                  lookup would go silent for most of its real filing history.
                </Lead>

                <Bullets
                  items={[
                    <>
                      The real problem:{' '}
                      <span className="font-mono text-xs">SalesRevenueNet</span> (through FY2015) →{' '}
                      <span className="font-mono text-xs">Revenues</span> (FY2016) →{' '}
                      <span className="font-mono text-xs">RevenueFromContractWithCustomerExcludingAssessedTax</span>{' '}
                      (FY2017+, the ASC 606 revenue-recognition standard) — three tags, one company, one line item.
                    </>,
                    <>
                      The fix: an ordered candidate-tag list per canonical concept, walked <em>per fiscal period</em>{' '}
                      — not once per company — so a company that switches tags mid-history gets the right tag in
                      every period, not just its most recent one.
                    </>,
                    <>
                      Every fact actually observed is landed, not just the winner — flagged{' '}
                      <span className="font-mono text-xs">IS_RESOLVED_PRIMARY</span>/
                      <span className="font-mono text-xs">RESOLUTION_RANK</span>, so the full audit trail stays
                      queryable underneath the resolved value.
                    </>,
                    <>
                      The honest boundary: this resolver only reaches entity-total revenue, not segment-level
                      revenue — SEC's companyfacts API doesn't expose segment-axis-tagged facts at all, confirmed
                      empirically against Apple's own real data.
                    </>,
                  ]}
                />

                <Callout variant="alarm">
                  A single lookup hardcoded to any one of Apple's three tags would silently produce zero data for
                  most of its real 19-year filing history — not a minor gap, a naive implementation's real failure
                  mode.
                </Callout>

                <TagResolutionCompare />

                <Example title="Two real bugs this exact resolver's downstream logic hit">
                  <div className="space-y-3">
                    <div>
                      <p className="font-medium text-foreground text-xs uppercase tracking-wide mb-1">
                        Bug 1 — 2U, LLC (CIK 1459417)
                      </p>
                      <p>
                        The same real fiscal year's <span className="font-mono text-xs">NetIncomeLoss</span>{' '}
                        comparative figure carries <span className="font-mono text-xs">period_start=2017-01-02</span>{' '}
                        in one filing but <span className="font-mono text-xs">2017-01-01</span> in a later filing's
                        comparative column — a genuine one-day XBRL tagging inconsistency in the company's own
                        data, not a resolver bug. Fixed by deduping on{' '}
                        <span className="font-mono text-xs">(cik, canonical_concept, period_end)</span> one layer
                        up, keeping the most-recently-filed value.
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-foreground text-xs uppercase tracking-wide mb-1">
                        Bug 2 — 1606 Corp (CIK 1877461)
                      </p>
                      <p>
                        A real micro-cap shell filer with $1,603-$13,944 FY2022-2024 revenue — dividing a
                        normal-sized operating loss by a near-zero denominator produced a mathematically correct
                        but economically meaningless -101,059% operating margin. Not a calculation bug — decision
                        0002 already names a revenue floor as the intended exclusion mechanism. Fixed by scoping
                        the accepted-range <em>test</em> to peer-eligible rows only, not by hiding the shell
                        filer's real data.
                      </p>
                    </div>
                  </div>
                </Example>

                <p className="text-xs text-muted-foreground">
                  Full algorithm and both bug root-causes:{' '}
                  <FootnoteMarker label="XBRL decisions">
                    See <span className="font-mono">docs/decisions/0003</span> (the resolver algorithm, live-verified
                    against Apple) and <span className="font-mono">docs/decisions/0005</span> §4 (both bugs, root-caused
                    and fixed against real data).
                  </FootnoteMarker>
                </p>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Card 3 -- Benchmarking Ratio Set */}
          <AccordionItem value="ratios">
            <AccordionTrigger>
              <div className="flex items-center justify-between w-full pr-2">
                <span className="text-base font-semibold">The Benchmarking Ratio Set — nine ratios, judgment-free quartiles</span>
                <span className="font-mono text-xs text-primary shrink-0 ml-3">n=2 peer group</span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-1">
                <Lead className="text-base md:text-lg">
                  Every peer comparison on this dashboard reduces to the same three-step statistical placement —
                  and the label it produces is deliberately never "good" or "bad."
                </Lead>

                <Bullets
                  items={[
                    <>
                      Four categories, cut by <em>financial-statement source</em>, not by ratio type — Growth &amp;
                      Scale, Profitability Waterfall (the outcome), Cost &amp; Investment Intensity (the drivers
                      behind it), Capital Efficiency &amp; Balance-Sheet Health.
                    </>,
                    <>
                      Nine specific peer-compared metrics:{' '}
                      <span className="font-mono text-xs">revenue_growth_yoy</span>,{' '}
                      <span className="font-mono text-xs">revenue_cagr_3yr</span>,{' '}
                      <span className="font-mono text-xs">gross_margin</span>,{' '}
                      <span className="font-mono text-xs">operating_margin</span>,{' '}
                      <span className="font-mono text-xs">net_margin</span>,{' '}
                      <span className="font-mono text-xs">sga_pct_revenue</span>,{' '}
                      <span className="font-mono text-xs">rnd_pct_revenue</span>,{' '}
                      <span className="font-mono text-xs">asset_turnover</span>,{' '}
                      <span className="font-mono text-xs">leverage_debt_to_equity</span>.
                    </>,
                    <>
                      Only companies meeting peer-set criteria (revenue ≥ $1M, a 10-K filed within 18 months)
                      contribute to a peer group's own p25/median/p75 — a shell or stale filer still gets shown
                      against the group, just labeled not eligible, never silently dropped.
                    </>,
                    <>
                      <span className="font-mono text-xs">quartile_position</span> is placed with{' '}
                      <span className="font-mono text-xs">percentile_cont</span> linear interpolation against the
                      group's own real cut points — never colored red/green, because top-quartile R&amp;D intensity
                      could mean aggressive investment, not inefficiency.
                    </>,
                  ]}
                />

                <Callout>
                  Why gross profit sometimes says "derived": ACI Worldwide never tags an explicit{' '}
                  <span className="font-mono text-xs">GrossProfit</span> XBRL concept at all, so the mart falls
                  back to the accounting identity revenue − cost of revenue — an identity, not an estimate, so it
                  doesn't violate the "exclude rather than guess" rule.
                </Callout>

                <Example title="Real worked example — gross margin, SIC 7372, FY2025, n=2">
                  p25 = 37.6504% · median = 41.4306% · p75 = 45.2107% — ACI Worldwide 48.99% →{' '}
                  <span className="font-mono text-xs">top_quartile</span>, 3D Systems 33.87% →{' '}
                  <span className="font-mono text-xs">bottom_quartile</span>. Hand-recomputed and matched to 6
                  decimal places in decision 0006's own verification pass.
                </Example>

                <QuartilePositionExplorer />

                <p className="text-xs text-muted-foreground">
                  Full ratio derivations:{' '}
                  <FootnoteMarker label="benchmarking decisions">
                    See <span className="font-mono">docs/decisions/0002</span> §3 (the four-category dimension set),{' '}
                    <span className="font-mono">docs/decisions/0005</span> §5 (per-company ratio construction), and{' '}
                    <span className="font-mono">docs/decisions/0006</span> §2 (peer statistics and the
                    judgment-free quartile call).
                  </FootnoteMarker>
                </p>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Card 4 -- MECE & the Pyramid Principle */}
          <AccordionItem value="mece">
            <AccordionTrigger>
              <div className="flex items-center justify-between w-full pr-2">
                <span className="text-base font-semibold">MECE &amp; the Pyramid Principle — the tree that shaped this product</span>
                <span className="font-mono text-xs text-primary shrink-0 ml-3">3 branches, 1 deliverable</span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-1">
                <Lead className="text-base md:text-lg">
                  Before a single collector was built, this project's actual question got split into three
                  non-overlapping branches — and the deliverable you can read today is that same tree, filled in
                  with real numbers.
                </Lead>

                <Bullets
                  items={[
                    <>
                      <span className="font-medium text-foreground">MECE</span> = Mutually Exclusive, Collectively
                      Exhaustive — every branch of a decomposition covers real, non-overlapping ground, and
                      together the branches cover the whole question with nothing left out.
                    </>,
                    <>
                      This project's root question split three ways, not two: Market Sizing (how large),
                      Competitive Benchmarking (how comps compare), and Defensibility &amp; Limitations (how much
                      to trust the answer) — the third branch is the one most first-pass framings skip.
                    </>,
                    <>
                      The <span className="font-medium text-foreground">Pyramid Principle</span> inverts how the
                      analysis gets written up: state the governing thought (the answer) first, then the three
                      action-titled sections that support it, then the MECE-organized appendix with the full
                      detail — never build the argument up to a conclusion at the end.
                    </>,
                    <>
                      <span className="font-medium text-foreground">SCR</span>{' '}
                      (Situation-Complication/Question-Resolution) is the sentence-level version of the same idea,
                      used to open the deliverable itself.
                    </>,
                  ]}
                />

                <IssueTreeDiagram />

                <Callout>
                  An action title states the actual pattern found, not a generic label. "SIC 7372 is a $276.2B
                  industry per Census, but public filers account for just 0.8% of it" is an action title;
                  "Market Sizing Results" would not be — decision 0002's own convention, carried through Phase 9's
                  real authored deliverable below.
                </Callout>

                <Example title="Real worked example — Phase 9's actual governing thought">
                  <div className="space-y-2">
                    <p className="italic">
                      "SIC 7372 is a $276.2 billion industry by Census's own measure, of which SEC-registered
                      public disclosure evidences only $2.1 billion (0.8%)
                      <span className="not-italic font-mono text-[10px] text-primary align-super"> [A]</span> — a
                      private-company-dominated market by construction, not a data gap
                      <span className="not-italic font-mono text-[10px] text-primary align-super"> [C]</span> —
                      and the one real peer comparison this sample supports splits sharply: ACI Worldwide is a
                      scaled, top-quartile-margin, double-digit-growth incumbent, while 3D Systems is smaller and
                      bottom-quartile
                      <span className="not-italic font-mono text-[10px] text-primary align-super"> [B]</span>, so
                      the public slice of this industry is not one representative peer group but two structurally
                      different businesses sharing a 4-digit SIC code."
                    </p>
                    <p className="text-xs text-muted-foreground">
                      One sentence, three branches answered at once — <span className="font-mono">[A]</span> Market
                      Sizing, <span className="font-mono">[B]</span> Competitive Benchmarking,{' '}
                      <span className="font-mono">[C]</span> Defensibility &amp; Limitations — exactly the
                      MECE-to-Pyramid pipeline above, applied for real, not illustrated in the abstract.
                    </p>
                  </div>
                </Example>

                <p className="text-xs text-muted-foreground">
                  <Link to="/results?sic=7372" className="underline underline-offset-2 hover:text-primary">
                    See the full deliverable on Results
                  </Link>{' '}
                  ·{' '}
                  <FootnoteMarker label="MECE and deliverable decisions">
                    See <span className="font-mono">docs/decisions/0002</span> (the full issue tree and deliverable
                    structure spec) and <span className="font-mono">docs/decisions/0009</span> (the real authored
                    deliverable) — also the standalone{' '}
                    <span className="font-mono">docs/deliverables/sic-7372-market-sizing-benchmark.md</span>.
                  </FootnoteMarker>
                </p>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <Card>
          <CardContent className="flex items-center justify-between flex-wrap gap-3">
            <p className="text-sm text-muted-foreground">
              New project-specific terms used above are defined in full in the Glossary.
            </p>
            <Link to="/glossary" className="text-sm font-mono text-primary underline underline-offset-2 hover:text-primary/80">
              Open Glossary →
            </Link>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}

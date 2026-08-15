import { PageContainer, PageHeading } from '@/components/layout/PageContainer'
import { Lead } from '@/components/primitives/Lead'
import { Bullets } from '@/components/primitives/Bullets'
import { Callout } from '@/components/primitives/Callout'
import { StatHighlight } from '@/components/primitives/StatHighlight'
import { Example } from '@/components/primitives/Example'
import { api, DEFAULT_SIC } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { formatUsdFull } from '@/lib/format'

export function RealWorld() {
  const tam = useFetch(() => api.tam(DEFAULT_SIC), [])

  return (
    <PageContainer>
      <PageHeading eyebrow="Real World / Corporate Applications" title="Where this workflow actually gets used" />

      <Lead className="max-w-2xl">
        A single PitchBook or S&amp;P Capital IQ Pro seat costs $12,000–$70,000 a year — this tool reconstructs the
        same market-sizing-and-comps workflow from data sources that are free.
      </Lead>

      <div className="mt-6 max-w-xl">
        <StatHighlight value={70000} format={(n) => `$12K–$${Math.round(n / 1000)}K/yr`} label="A single PitchBook / Capital IQ Pro seat, per year" />
      </div>

      <div className="mt-10 space-y-3 max-w-2xl">
        <h2 className="font-serif text-xl text-foreground">Concrete scenarios</h2>
        <Bullets
          items={[
            'A PE associate scoping an industry TAM before an IC memo, without a CapIQ seat.',
            'A corp-dev team sizing an adjacent market for a build-vs-buy call.',
            "An equity-research analyst cross-checking a company's own TAM claim in an S-1 or investor deck against its real public peer set.",
            'A strategy-consulting associate building the "market sizing" exhibit under deadline pressure.',
          ]}
        />
      </div>

      <Callout className="mt-8 max-w-2xl" title="Augments, never replaces">
        This class of tool augments, never replaces, real paid CapIQ/PitchBook/Preqin access for deal-critical
        decisions — those products offer broader coverage, live pricing, and real private-company data this tool
        structurally can't reach (it is built entirely from free public SEC EDGAR/BLS/Census data).
      </Callout>

      {tam.data && (
        <div className="mt-10 max-w-xl">
          <Example title={`SIC 7372, FY${tam.data.fiscal_year} — the concrete demonstration`}>
            Lens 1 (public-filer aggregate): {formatUsdFull(tam.data.lens1_public_company_revenue)} across{' '}
            {tam.data.filer_count} filers, vs. Lens 2 (Census total industry):{' '}
            {formatUsdFull(tam.data.lens2_total_industry_receipts)}. Confidence tier:{' '}
            <strong>{tam.data.confidence_tier}</strong> — this is exactly the kind of self-disclosed limitation a
            paid product has little commercial incentive to lead with.
          </Example>
        </div>
      )}
    </PageContainer>
  )
}

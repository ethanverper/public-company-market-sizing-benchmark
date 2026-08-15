import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageContainer, PageHeading } from '@/components/layout/PageContainer'
import { SicCombobox } from '@/components/primitives/SicCombobox'
import { Callout } from '@/components/primitives/Callout'
import { Button } from '@/components/ui/button'
import { api, DEFAULT_SIC } from '@/lib/api'
import { useFetch } from '@/lib/use-fetch'
import { ArrowRight } from 'lucide-react'

export function Inputs() {
  const sicCodes = useFetch(() => api.sicCodes(), [])
  const [selected, setSelected] = useState<string | null>(DEFAULT_SIC)
  const navigate = useNavigate()

  return (
    <PageContainer>
      <PageHeading
        eyebrow="Inputs"
        title="Choose an industry code"
        lead="The only input this tool takes. Select from the real, currently-known SIC universe below -- constrained by design, not free text."
      />

      <div className="max-w-xl space-y-4">
        <SicCombobox
          options={sicCodes.data ?? []}
          value={selected}
          onChange={setSelected}
          loading={sicCodes.loading}
        />

        <Callout title="Where this list comes from">
          Sourced live from{' '}
          <code className="font-mono text-xs">stg_edgar__sic_index</code> — SEC EDGAR's own{' '}
          <code className="font-mono text-xs">browse-edgar</code> discovery feed, pulled by this project's Airflow-
          orchestrated collector. It is a snapshot of what this specific pipeline has discovered and run a full
          companyfacts pull against, not an exhaustive list of every SIC code that exists — codes with zero known
          filers, or codes this pipeline has never targeted, will not appear. Each option shows both the full known
          filer count and how many of those actually resolved financials, since the two numbers can differ
          materially (see <span className="font-mono text-xs">sample_coverage_ratio</span> in{' '}
          <span className="font-mono text-xs">mart_tam_estimate</span>).
        </Callout>

        <Button
          size="lg"
          disabled={!selected}
          onClick={() => selected && navigate(`/results?sic=${selected}`)}
        >
          Run this code <ArrowRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </PageContainer>
  )
}

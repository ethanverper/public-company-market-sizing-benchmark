{#
  Phase 6: re-derives tam_low/tam_high and confidence_tier independently
  from mart_tam_estimate's own upstream columns (lens1/lens2 revenue,
  filer_count, sample_coverage_ratio, investigate_flag) and fails any row
  where the stored value disagrees -- specifically exercises the one
  invariant this model's whole confidence-language purpose depends on:
  confidence_tier must never read 'high' when Phase 5's own investigate_flag
  fired, since that would silently overstate confidence in a TAM figure
  mart_market_sizing itself has already flagged as needing investigation.
#}
with expected as (
    select
        sic,
        fiscal_year,
        tam_low,
        tam_high,
        confidence_tier,
        least(lens1_public_company_revenue, coalesce(lens2_total_industry_receipts, lens1_public_company_revenue)) as expected_tam_low,
        greatest(lens1_public_company_revenue, coalesce(lens2_total_industry_receipts, lens1_public_company_revenue)) as expected_tam_high,
        case
            when investigate_flag is not null then 'low'
            when lens2_total_industry_receipts is null then 'low'
            when filer_count < 5 then 'low'
            when sample_coverage_ratio is null or sample_coverage_ratio < 0.5 then 'low'
            when filer_count >= 5 and sample_coverage_ratio >= 0.9 then 'high'
            else 'moderate'
        end as expected_confidence_tier
    from {{ ref('mart_tam_estimate') }}
)

select *
from expected
where tam_low != expected_tam_low
   or tam_high != expected_tam_high
   or confidence_tier != expected_confidence_tier

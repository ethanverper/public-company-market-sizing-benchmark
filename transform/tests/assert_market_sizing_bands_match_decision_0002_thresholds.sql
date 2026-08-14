{#
  Re-derives coverage_interpretation and investigate_flag directly from
  decision 0002 section 2's stated thresholds (>70% / 30-70% / <30%;
  >100% or <10%-with-n>=5) and fails any row where the mart's stored label
  disagrees with what the ratio itself implies — the actual "genuinely
  exercise the tests" check for the banding logic, not just a schema-level
  accepted_values check that the label is spelled correctly.
#}
with expected as (
    select
        sic,
        fiscal_year,
        public_market_coverage_ratio,
        filer_count,
        coverage_interpretation,
        investigate_flag,
        case
            when lens2_total_industry_receipts is null then 'no_lens2_data'
            when public_market_coverage_ratio > 0.70 then 'public_company_dominated'
            when public_market_coverage_ratio >= 0.30 then 'meaningful_private_share'
            else 'private_company_dominated'
        end as expected_interpretation,
        case
            when lens2_total_industry_receipts is null then null
            when public_market_coverage_ratio > 1.00 then 'investigate_crosswalk_or_segment_mismatch'
            when public_market_coverage_ratio < 0.10 and filer_count >= 5 then 'investigate_comp_set_too_narrow'
            else null
        end as expected_flag
    from {{ ref('mart_market_sizing') }}
)

select *
from expected
where coverage_interpretation != expected_interpretation
   or coalesce(investigate_flag, 'NONE') != coalesce(expected_flag, 'NONE')

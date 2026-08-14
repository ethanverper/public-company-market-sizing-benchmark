{#
  Recomputes public_market_coverage_ratio independently from its two source
  columns and fails any row where the stored ratio doesn't match — catches a
  silent arithmetic regression (wrong join, wrong unit conversion) rather
  than trusting the model's own computation was correct just because the
  model ran without error.
#}
select
    sic,
    fiscal_year,
    lens1_public_company_revenue,
    lens2_total_industry_receipts,
    public_market_coverage_ratio,
    lens1_public_company_revenue / nullif(lens2_total_industry_receipts, 0) as recomputed_ratio
from {{ ref('mart_market_sizing') }}
where lens2_total_industry_receipts is not null
  and abs(
      public_market_coverage_ratio
      - (lens1_public_company_revenue / nullif(lens2_total_industry_receipts, 0))
  ) > 0.0000001

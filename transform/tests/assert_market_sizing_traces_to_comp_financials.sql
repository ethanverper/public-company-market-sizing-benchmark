{#
  Real cross-mart referential integrity check (task-specified): every
  (sic, fiscal_year) in mart_market_sizing's Lens 1 aggregate must be
  traceable to at least one real company row in mart_comp_financials with
  matching sic and fiscal_year and non-null revenue — i.e. Lens 1's sum
  didn't come from nowhere. A plain dbt `relationships` test only checks a
  single column's foreign-key existence; this checks the compound
  (sic, fiscal_year) grain the aggregation actually depends on.
#}
select
    ms.sic,
    ms.fiscal_year,
    ms.lens1_public_company_revenue,
    ms.filer_count
from {{ ref('mart_market_sizing') }} ms
left join (
    select distinct sic, fiscal_year
    from {{ ref('mart_comp_financials') }}
    where revenue is not null
) cf
    on cf.sic = ms.sic
    and cf.fiscal_year = ms.fiscal_year
where cf.sic is null

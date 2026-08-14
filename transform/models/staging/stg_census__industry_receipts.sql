{#
  Same append-only dedup discipline (live: 3 raw rows / 1 distinct, one per
  collector run pulling the same NAICS/vintage combination).

  RECEIPTS/ANNUAL_PAYROLL are landed in Census's native convention — $
  thousands (see sql/001_raw_schema.sql's column comments) — converted to
  whole dollars here so every downstream mart works in one consistent unit
  (XBRL facts are already whole dollars; mixing units silently would be
  exactly the kind of silent error this phase is flagged as highest-risk
  for).
#}
with source as (
    select * from {{ source('raw', 'census_industry_receipts') }}
),

deduped as (
    select
        *,
        row_number() over (
            partition by naics_code, dataset, vintage_year, geo_level
            order by ingested_at desc
        ) as rn
    from source
)

select
    naics_code,
    dataset,
    vintage_year,
    geo_level,
    receipts * 1000 as receipts_usd,
    establishments,
    employees,
    annual_payroll * 1000 as annual_payroll_usd,
    ingested_at
from deduped
where rn = 1

{#
  Dedup on the natural key BLS's own file grain implies: one row per
  (resolved industry code, area, ownership code, aggregation level, year,
  quarter) — same append-only re-run duplication as the other RAW tables
  (live: 12 raw rows / 4 distinct at the time this model was built, an exact
  3x from three separate collector runs).

  RESOLUTION_FELL_BACK is passed through, not filtered on — decision 0003
  section 3's disclosed gap (BLS's small-file API does not publish every
  requested NAICS code nationally; this project's collector walks the code
  down to the nearest published ancestor and records whether it had to).
  Downstream marts must not treat a fallback figure as if it were the exact
  requested code's data without surfacing that it isn't.
#}
with source as (
    select * from {{ source('raw', 'bls_qcew_industry') }}
),

deduped as (
    select
        *,
        row_number() over (
            partition by resolved_industry_code, area_fips, own_code, agglvl_code, year, qtr
            order by ingested_at desc
        ) as rn
    from source
)

select
    requested_industry_code,
    resolved_industry_code,
    resolution_fell_back,
    area_fips,
    own_code,
    agglvl_code,
    year,
    qtr,
    annual_avg_estabs,
    annual_avg_emplvl,
    total_annual_wages,
    avg_annual_pay,
    disclosure_code,
    ingested_at
from deduped
where rn = 1

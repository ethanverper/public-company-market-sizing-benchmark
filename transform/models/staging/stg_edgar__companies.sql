{#
  RAW.EDGAR_COMPANIES is landed by a plain INSERT (no MERGE/upsert) every
  collector run, so re-running the same SIC pull twice — which has genuinely
  happened here, once in Phase 3's own verification and again via Phase 4's
  Airflow trigger — lands the exact same CIK twice (confirmed live: 50 raw
  rows / 25 distinct CIKs at the time this model was built). This stage is
  the one place that dedup happens, keeping the most-recently-ingested row
  per CIK so a company's dimension attributes (name, SIC, fiscal year end)
  never fan out a downstream join.
#}
with source as (
    select * from {{ source('raw', 'edgar_companies') }}
),

deduped as (
    select
        *,
        row_number() over (
            partition by cik
            order by ingested_at desc
        ) as rn
    from source
)

select
    cik,
    entity_name,
    sic,
    sic_description,
    fiscal_year_end,
    category,
    tickers,
    exchanges,
    source_url,
    ingested_at
from deduped
where rn = 1

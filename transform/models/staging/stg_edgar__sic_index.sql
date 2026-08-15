{#
  RAW.SEC_SIC_INDEX is Phase 3's discovery-layer landing for the full
  SIC -> CIK universe (SEC's browse-edgar Atom feed) — every CIK the
  collector *discovered* as matching the target SIC code, before
  EDGAR_MAX_COMPANIES capped how many of those got a full companyfacts pull
  (decision 0005's disclosed limitation: 25 of however many were discovered).
  Phase 5 never staged this table because neither of its two marts needed it;
  Phase 6 does — it is the real, dynamically-queryable denominator for "what
  share of the known public-filer universe for this SIC did the pipeline
  actually resolve financials for", used by mart_tam_estimate's confidence
  tier (see docs/decisions/0006-...md) instead of hardcoding the
  EDGAR_MAX_COMPANIES env value as a stale constant.

  Same append-only-RAW dedup pattern as every other staging model here:
  SEC_SIC_INDEX is landed by a plain INSERT per collector run (Phase 3's own
  verification run plus Phase 4's Airflow trigger both landed the same
  discovery pull), so this stage dedupes to the most-recently-discovered row
  per (sic, cik).
#}
with source as (
    select * from {{ source('raw', 'sec_sic_index') }}
),

deduped as (
    select
        *,
        row_number() over (
            partition by sic, cik
            order by discovered_at desc
        ) as rn
    from source
)

select
    sic,
    cik,
    source_url,
    discovered_at
from deduped
where rn = 1

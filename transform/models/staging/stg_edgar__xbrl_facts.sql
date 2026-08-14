{#
  Dedup key is (cik, canonical_concept, period_end) — NOT also xbrl_tag/
  accession_number. Two real, distinct duplication sources land in
  RAW.EDGAR_XBRL_FACTS and both have to collapse here:

  1. Plain re-ingestion duplicates (append-only collector, no MERGE): the
     exact same (tag, accession) landed twice across repeated collector runs
     (live: 1,618 raw rows / 809 distinct facts, an exact 2x from Phase 3's
     verification run plus Phase 4's Airflow trigger re-running the same
     pull).
  2. A genuine XBRL-adjacent surprise found while building this model, not
     present in Phase 3's own testing: 2U, LLC (CIK 1459417) reports its
     FY2017 NetIncomeLoss comparative figure with period_start = 2017-01-02
     in its FY2017 10-K (filed 2018) but period_start = 2017-01-01 in its
     FY2019 10-K's two-year-back comparative column (filed 2020) — same
     real fiscal year, same period_end, same value, but a one-day-different
     start date. xbrl_concepts.resolve_concept groups by the exact
     (start, end) tuple as period identity (correct behavior, per its own
     docstring), so this genuinely produces two distinct "IS_RESOLVED_PRIMARY
     = TRUE" rows for what is really one fiscal period once you group only
     by period_end. Collapsing to (cik, concept, period_end) and keeping the
     most-recently-*filed* value (mirroring xbrl_concepts._latest_per_period's
     own "latest filing wins" rule, applied one level up) resolves this the
     same principled way Phase 3 already resolves ordinary restatement
     re-reporting.

  Filters to IS_RESOLVED_PRIMARY = TRUE — decision 0003's whole point in
  landing that column: the winning value per (CIK, concept, fiscal period)
  after xbrl_concepts.resolve_concept's per-period tag-priority fallback, not
  every candidate tag considered. The full RAW.EDGAR_XBRL_FACTS audit trail
  (every candidate + its rank) stays queryable in RAW for anyone who needs to
  inspect *why* a given tag won; this project's marts only ever consume the
  resolved value.
#}
with source as (
    select * from {{ source('raw', 'edgar_xbrl_facts') }}
),

deduped as (
    select
        *,
        row_number() over (
            partition by cik, canonical_concept, period_end
            order by filed_date desc, ingested_at desc
        ) as rn
    from source
    where is_resolved_primary
)

select
    cik,
    canonical_concept,
    xbrl_tag,
    taxonomy,
    unit,
    resolution_rank,
    period_start,
    period_end,
    fiscal_year_label,
    fiscal_period_label,
    value,
    form,
    accession_number,
    filed_date,
    ingested_at
from deduped
where rn = 1

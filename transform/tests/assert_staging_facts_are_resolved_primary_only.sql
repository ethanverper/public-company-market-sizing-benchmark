{#
  Independent regression check on decision 0003's whole reason for landing
  IS_RESOLVED_PRIMARY: every row stg_edgar__xbrl_facts exposes must trace
  back to a RAW row that was actually flagged as the winning tag for its
  period. This re-checks against the raw source directly (not just the
  model's own WHERE clause) so a future edit that drops the filter would
  fail this test even if the model itself "runs fine".
#}
select
    stg.cik,
    stg.canonical_concept,
    stg.period_end,
    raw.is_resolved_primary
from {{ ref('stg_edgar__xbrl_facts') }} stg
inner join {{ source('raw', 'edgar_xbrl_facts') }} raw
    on raw.cik = stg.cik
    and raw.canonical_concept = stg.canonical_concept
    and raw.xbrl_tag = stg.xbrl_tag
    and raw.period_end = stg.period_end
    and raw.accession_number = stg.accession_number
where raw.is_resolved_primary = false

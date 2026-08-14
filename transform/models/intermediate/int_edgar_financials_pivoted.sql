{#
  Pivots stg_edgar__xbrl_facts from long form (one row per CIK x canonical
  concept x fiscal period) to wide form (one row per CIK x fiscal period,
  one column per canonical concept) — the shape mart_comp_financials needs
  to compute cross-concept ratios (e.g. gross margin needs revenue AND
  cost_of_revenue on the same row). Conditional aggregation rather than a
  pivot() syntax: several canonical concepts (revenue, gross_profit,
  operating_income, ...) can legitimately be absent for a given company/year
  (decision 0002's own "exclude rather than guess" default) — max(case when)
  naturally produces NULL for a missing concept instead of erroring on a
  fixed pivot column list mismatch.

  Grain: one row per (cik, period_end). period_start/fiscal_year_label are
  taken from whichever duration concept actually resolved for that period
  (not hardcoded to "revenue"'s row) — duration facts for the same
  company/period share the same (start, end) by construction of the XBRL
  period grouping in xbrl_concepts.resolve_concept, but revenue itself is
  occasionally the one missing concept for a period that still has other
  income-statement facts resolved.
#}
with facts as (
    select * from {{ ref('stg_edgar__xbrl_facts') }}
)

select
    cik,
    period_end,
    max(period_start) as period_start,
    max(fiscal_year_label) as fiscal_year_label,
    max(case when canonical_concept = 'revenue' then value end) as revenue,
    max(case when canonical_concept = 'cost_of_revenue' then value end) as cost_of_revenue,
    max(case when canonical_concept = 'gross_profit' then value end) as gross_profit_reported,
    max(case when canonical_concept = 'operating_income' then value end) as operating_income,
    max(case when canonical_concept = 'net_income' then value end) as net_income,
    max(case when canonical_concept = 'sga_expense' then value end) as sga_expense,
    max(case when canonical_concept = 'rnd_expense' then value end) as rnd_expense,
    max(case when canonical_concept = 'total_assets' then value end) as total_assets,
    max(case when canonical_concept = 'stockholders_equity' then value end) as stockholders_equity,
    max(case when canonical_concept = 'long_term_debt' then value end) as long_term_debt,
    max(case when canonical_concept = 'current_debt' then value end) as current_debt,
    max(case when canonical_concept = 'depreciation_amortization' then value end) as depreciation_amortization
from facts
group by cik, period_end

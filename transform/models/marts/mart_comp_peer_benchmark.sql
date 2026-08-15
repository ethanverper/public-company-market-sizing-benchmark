{#
  Phase 6 (quant-analyst): "where does each comp stand vs. peer
  median/quartile" -- decision 0002 issue-tree node B3, the actual
  competitive-benchmarking output the project's whole pitch promises and
  which docs/decisions/0005-...md confirmed did not exist yet.

  Grain: one row per (cik, period_end, metric_name) -- every company/period
  int_comp_financials_metrics_long carries, INCLUDING companies that do not
  meet_peer_set_criteria themselves (a shell filer or a stale filer is real
  data, not noise to drop -- same "flag, don't filter" discipline Phase 5
  established for mart_comp_financials). A non-eligible company's own metric
  value is still shown positioned against its (eligible-only) peer group,
  labeled is_peer_eligible = FALSE so a consumer never mistakes "shown for
  context" for "counted in the distribution it's being compared to".

  quartile_position is a purely statistical placement against the peer
  distribution's own cut points (p25/median/p75) -- deliberately NOT a
  good/bad judgment. Decision 0002 frames Category C (cost/investment
  intensity) and D's leverage explicitly as descriptive drivers, not
  performance outcomes (e.g. "top_quartile" R&D intensity could mean
  aggressive strategic investment, not inefficiency) -- baking a directional
  "better/worse" label into R&D% or leverage would be an interpretive
  judgment this mart has no basis to make. Phase 9 (deliverable authoring)
  and this agent's own written interpretation are where category-specific
  meaning gets attached to a bare quartile placement, per this project's
  standing "interpretation, never prescription" mandate.

  Boundary convention (matches ties consistently): a value exactly equal to
  a cut point is placed in the higher band (value = p75 -> top_quartile,
  value = peer_median -> above_median, value = p25 -> below_median). This
  mirrors the >= convention already used by mart_market_sizing's own
  coverage_interpretation bands.
#}
with metrics as (
    select * from {{ ref('int_comp_financials_metrics_long') }}
),

stats as (
    select * from {{ ref('mart_peer_benchmark_stats') }}
),

joined as (
    select
        m.cik,
        m.entity_name,
        m.sic,
        m.sic_description,
        m.period_start,
        m.period_end,
        m.fiscal_year,
        m.metric_category,
        m.metric_name,
        m.metric_value,
        m.meets_peer_set_criteria as is_peer_eligible,
        s.peer_n,
        s.peer_p25,
        s.peer_median,
        s.peer_p75,
        s.peer_min,
        s.peer_max,
        s.low_n_flag as peer_stats_low_n
    from metrics m
    left join stats s
        on s.sic = m.sic
        and s.fiscal_year = m.fiscal_year
        and s.metric_name = m.metric_name
)

select
    cik,
    entity_name,
    sic,
    sic_description,
    period_start,
    period_end,
    fiscal_year,
    metric_category,
    metric_name,
    metric_value,
    is_peer_eligible,
    peer_n,
    peer_p25,
    peer_median,
    peer_p75,
    peer_min,
    peer_max,
    peer_stats_low_n,
    case
        when metric_value is null then null
        when peer_n is null or peer_n = 0 then null
        when metric_value >= peer_p75 then 'top_quartile'
        when metric_value >= peer_median then 'above_median'
        when metric_value >= peer_p25 then 'below_median'
        else 'bottom_quartile'
    end as quartile_position
from joined

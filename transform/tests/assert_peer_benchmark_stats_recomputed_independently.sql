{#
  Phase 6: recomputes peer p25/median/p75 directly from mart_comp_financials
  (not through int_comp_financials_metrics_long's unpivot) for one concrete
  metric -- gross_margin -- scoped to meets_peer_set_criteria = TRUE, and
  fails any (sic, fiscal_year) where mart_peer_benchmark_stats' stored
  gross_margin statistics disagree with the independent recomputation. This
  exercises both the unpivot logic and the aggregation logic in one shot,
  matching this project's established "genuinely exercise the highest-risk
  logic" pattern (docs/decisions/0005-...md's own singular tests).
#}
with recomputed as (
    select
        sic,
        fiscal_year,
        count(*) as recomputed_peer_n,
        percentile_cont(0.25) within group (order by gross_margin) as recomputed_p25,
        median(gross_margin) as recomputed_median,
        percentile_cont(0.75) within group (order by gross_margin) as recomputed_p75
    from {{ ref('mart_comp_financials') }}
    where meets_peer_set_criteria = true
      and gross_margin is not null
    group by sic, fiscal_year
),

stored as (
    select
        sic,
        fiscal_year,
        peer_n,
        peer_p25,
        peer_median,
        peer_p75
    from {{ ref('mart_peer_benchmark_stats') }}
    where metric_name = 'gross_margin'
)

select
    r.sic,
    r.fiscal_year,
    r.recomputed_peer_n,
    s.peer_n,
    r.recomputed_p25,
    s.peer_p25,
    r.recomputed_median,
    s.peer_median,
    r.recomputed_p75,
    s.peer_p75
from recomputed r
inner join stored s on s.sic = r.sic and s.fiscal_year = r.fiscal_year
where r.recomputed_peer_n != s.peer_n
   or abs(r.recomputed_p25 - s.peer_p25) > 0.0000001
   or abs(r.recomputed_median - s.peer_median) > 0.0000001
   or abs(r.recomputed_p75 - s.peer_p75) > 0.0000001

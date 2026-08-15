{#
  Phase 6: re-derives quartile_position directly from mart_comp_peer_benchmark's
  own metric_value against its own peer_p25/peer_median/peer_p75 columns (the
  same >= boundary convention documented in the model) and fails any row
  where the stored label disagrees -- catches a wrong comparison operator or
  a swapped boundary, the same "recompute the banding logic, don't just
  schema-check the label spelling" discipline as
  assert_market_sizing_bands_match_decision_0002_thresholds.sql.
#}
with expected as (
    select
        cik,
        period_end,
        metric_name,
        metric_value,
        peer_p25,
        peer_median,
        peer_p75,
        quartile_position,
        case
            when metric_value is null then null
            when peer_n is null or peer_n = 0 then null
            when metric_value >= peer_p75 then 'top_quartile'
            when metric_value >= peer_median then 'above_median'
            when metric_value >= peer_p25 then 'below_median'
            else 'bottom_quartile'
        end as expected_position
    from {{ ref('mart_comp_peer_benchmark') }}
)

select *
from expected
where coalesce(quartile_position, 'NONE') != coalesce(expected_position, 'NONE')

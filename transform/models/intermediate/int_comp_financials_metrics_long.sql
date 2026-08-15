{#
  Phase 6 (quant-analyst): unpivots mart_comp_financials' nine peer-compared
  ratios (decision 0002 section 3's four benchmarking categories, minus
  absolute revenue itself and gross_profit-in-dollars — decision 0002 is
  explicit that absolute revenue is "context, not a peer-compared ratio")
  from wide form (one row per company/period, one column per ratio) to long
  form (one row per company/period/metric) — the shape peer-group aggregation
  needs (`group by sic, fiscal_year, metric_name`) without a nine-way UNION
  living inside every downstream consumer.

  This model deliberately reads from a mart (mart_comp_financials), not a
  staging/intermediate table further upstream — Phase 6 is explicitly
  layered "on top of" Phase 5's already-verified marts per this project's own
  phase boundary (docs/decisions/0005-...md's own closing line: "peer
  median/quartile benchmarking statistics are ... Phase 6's job"), not a
  re-derivation of Phase 5's ratio arithmetic. No ratio is recomputed here;
  every metric_value is passed through byte-for-byte from
  mart_comp_financials.

  net_margin's lower-comparability caveat (decision 0002 section 3: distorted
  by tax jurisdiction and one-offs) is carried through unchanged — it is
  still included as a benchmarked metric, per decision 0002's own explicit
  choice to include it with a caveat rather than exclude it.
#}
with base as (
    select * from {{ ref('mart_comp_financials') }}
),

unioned as (
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'A_growth_scale' as metric_category, 'revenue_growth_yoy' as metric_name,
        revenue_growth_yoy as metric_value
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'A_growth_scale', 'revenue_cagr_3yr',
        revenue_cagr_3yr
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'B_profitability_waterfall', 'gross_margin',
        gross_margin
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'B_profitability_waterfall', 'operating_margin',
        operating_margin
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'B_profitability_waterfall', 'net_margin',
        net_margin
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'C_cost_investment_intensity', 'sga_pct_revenue',
        sga_pct_revenue
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'C_cost_investment_intensity', 'rnd_pct_revenue',
        rnd_pct_revenue
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'D_capital_efficiency_balance_sheet', 'asset_turnover',
        asset_turnover
    from base
    union all
    select cik, entity_name, sic, sic_description, period_start, period_end, fiscal_year,
        meets_peer_set_criteria, 'D_capital_efficiency_balance_sheet', 'leverage_debt_to_equity',
        leverage_debt_to_equity
    from base
)

select * from unioned

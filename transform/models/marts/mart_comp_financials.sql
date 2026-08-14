{#
  "Comp financials" mart — decision 0002 section 3's four-category
  benchmarking dimension set, computed as real ratios (not passed through
  raw), one clean row per company per fiscal period. Base input is
  int_edgar_financials_pivoted, which already only carries
  IS_RESOLVED_PRIMARY = TRUE facts (filtered in stg_edgar__xbrl_facts) — that
  is the entire point of that column existing (decision 0003 section 1).

  Ratio-safety: every division guards its denominator with nullif(x, 0) —
  Snowflake raises a hard divide-by-zero error otherwise, and a $0-revenue
  or $0-total-assets period is a real (if rare) state a micro-cap/shell
  filer can be in (see 1606 Corp's $7,195 FY2024 revenue, a real filer in
  this project's own matched universe) — the correct behavior is a NULL
  ratio for that period, not a crashed model run.

  gross_profit: uses the directly-tagged GrossProfit XBRL fact where a
  company discloses one (64 of ~124 companies with resolved revenue, live),
  falling back to the accounting identity revenue - cost_of_revenue when
  both components are resolved but no explicit GrossProfit tag exists (e.g.
  ACI Worldwide, confirmed live: no GrossProfit fact in its XBRL history at
  all, but Revenue and CostOfGoodsAndServicesSold both resolve every year).
  This is arithmetic, not an estimate — GrossProfit's own XBRL definition
  *is* Revenue minus COGS — so deriving it is not a violation of decision
  0002's "exclude rather than guess" default. gross_profit_is_derived
  discloses which path was used, per this project's own established
  "disclose the substitution, never hide it" pattern (mirrors
  RESOLUTION_FELL_BACK / IS_RESOLVED_PRIMARY elsewhere in this pipeline).

  Peer-set eligibility (decision 0002 issue-tree node B1) is surfaced as a
  flag, not a filter: this mart keeps every company/period (a shell filer
  with $7,195 revenue is real data, not noise to silently drop), and
  meets_peer_set_criteria lets Phase 6's benchmarking-statistics layer
  decide what belongs in a peer median/quartile without this mart making
  that call for it.
#}
with financials as (
    select * from {{ ref('int_edgar_financials_pivoted') }}
),

companies as (
    select * from {{ ref('stg_edgar__companies') }}
),

latest_filing as (
    select
        cik,
        max(filed_date) as most_recent_filed_date
    from {{ ref('stg_edgar__xbrl_facts') }}
    group by cik
),

joined as (
    select
        f.cik,
        c.entity_name,
        c.sic,
        c.sic_description,
        f.period_start,
        f.period_end,
        extract(year from f.period_end) as fiscal_year,
        f.fiscal_year_label,
        f.revenue,
        f.cost_of_revenue,
        coalesce(f.gross_profit_reported, f.revenue - f.cost_of_revenue) as gross_profit,
        (f.gross_profit_reported is null and f.revenue is not null and f.cost_of_revenue is not null) as gross_profit_is_derived,
        f.operating_income,
        f.net_income,
        f.sga_expense,
        f.rnd_expense,
        f.total_assets,
        f.stockholders_equity,
        (coalesce(f.long_term_debt, 0) + coalesce(f.current_debt, 0)) as total_debt,
        (f.long_term_debt is null and f.current_debt is null) as total_debt_is_unknown,
        f.depreciation_amortization,
        lf.most_recent_filed_date
    from financials f
    inner join companies c on c.cik = f.cik
    left join latest_filing lf on lf.cik = f.cik
)

select
    cik,
    entity_name,
    sic,
    sic_description,
    period_start,
    period_end,
    fiscal_year,
    fiscal_year_label,

    -- Category A: Growth & Scale
    revenue,
    (revenue - lag(revenue) over (partition by cik order by period_end))
        / nullif(lag(revenue) over (partition by cik order by period_end), 0) as revenue_growth_yoy,
    power(
        nullif(revenue, 0) / nullif(lag(revenue, 3) over (partition by cik order by period_end), 0),
        1.0 / 3
    ) - 1 as revenue_cagr_3yr,

    -- Category B: Profitability / Margin Waterfall
    gross_profit,
    gross_profit_is_derived,
    gross_profit / nullif(revenue, 0) as gross_margin,
    operating_income / nullif(revenue, 0) as operating_margin,
    net_income / nullif(revenue, 0) as net_margin,

    -- Category C: Cost & Investment Intensity
    sga_expense / nullif(revenue, 0) as sga_pct_revenue,
    rnd_expense / nullif(revenue, 0) as rnd_pct_revenue,

    -- Category D: Capital Efficiency & Balance-Sheet Health
    total_assets,
    stockholders_equity,
    revenue / nullif(total_assets, 0) as asset_turnover,
    total_debt,
    total_debt_is_unknown,
    total_debt / nullif(stockholders_equity, 0) as leverage_debt_to_equity,

    -- Supporting context (not one of decision 0002's four named categories,
    -- landed because Phase 3 already resolved it and it is the standard
    -- EBITDA-proxy add-back a later phase would otherwise have to re-derive)
    depreciation_amortization,

    -- Peer-set eligibility (decision 0002 section 3, issue-tree node B1) --
    -- a disclosed flag, not an applied filter (see this model's doc block).
    (
        revenue is not null
        and revenue >= 1000000
        and most_recent_filed_date is not null
        and most_recent_filed_date >= dateadd('month', -18, current_date())
    ) as meets_peer_set_criteria

from joined

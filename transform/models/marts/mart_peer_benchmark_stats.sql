{#
  Phase 6 (quant-analyst): the peer median/quartile statistics
  docs/decisions/0005-...md explicitly named as out of scope for Phase 5 and
  handed to Phase 6 — "consuming meets_peer_set_criteria" exactly as
  instructed, not re-deriving peer-eligibility logic here.

  Grain: one row per (sic, fiscal_year, metric_category, metric_name).
  Population: only int_comp_financials_metrics_long rows where
  meets_peer_set_criteria = TRUE (Phase 5's disclosed flag) and the metric
  itself resolved (metric_value is not null) -- a filer missing rnd_pct_revenue
  because it never tags an R&D concept should not silently pull the peer R&D
  distribution toward zero; it should simply not contribute an observation
  (decision 0002's "exclude rather than guess" default, applied here to
  peer-statistic construction, not just individual-company ratios).

  median()/percentile_cont() are both NULL-tolerant in Snowflake (NULLs are
  excluded from the ordered set, not treated as zero), so filtering
  metric_value is not null is a belt-and-suspenders documentation choice, not
  strictly required for correctness -- kept explicit anyway per this
  project's "disclose the substitution, never hide it" pattern.

  low_n_flag reuses decision 0002 section 3's own stated low-n bar (fewer
  than ~5 filers is genuinely noisy) rather than inventing a new threshold --
  the same number mart_market_sizing's investigate_comp_set_too_narrow flag
  already uses for Lens 1's filer count.
#}
with metrics as (
    select * from {{ ref('int_comp_financials_metrics_long') }}
    where meets_peer_set_criteria = true
      and metric_value is not null
),

stats as (
    select
        sic,
        max(sic_description) as sic_description,
        fiscal_year,
        metric_category,
        metric_name,
        count(*) as peer_n,
        percentile_cont(0.25) within group (order by metric_value) as peer_p25,
        median(metric_value) as peer_median,
        percentile_cont(0.75) within group (order by metric_value) as peer_p75,
        min(metric_value) as peer_min,
        max(metric_value) as peer_max
    from metrics
    group by sic, fiscal_year, metric_category, metric_name
)

select
    sic,
    sic_description,
    fiscal_year,
    metric_category,
    metric_name,
    peer_n,
    peer_p25,
    peer_median,
    peer_p75,
    peer_min,
    peer_max,
    (peer_n < 5) as low_n_flag
from stats

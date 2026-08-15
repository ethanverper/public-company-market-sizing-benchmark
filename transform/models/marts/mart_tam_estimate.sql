{#
  Phase 6 (quant-analyst): turns mart_market_sizing's two lenses and Public
  Market Coverage ratio into an actual stated TAM range with confidence
  language, per this project's roadmap Phase 6 entry and decision 0002
  section 2's "TAM is always reported as a range, never a bare point figure"
  requirement. No new revenue arithmetic happens here -- lens1/lens2 figures
  are passed through unchanged from mart_market_sizing; this model only adds
  the range framing, the primary-lens choice, and the confidence tier.

  ---- Why [least(lens1, lens2), greatest(lens1, lens2)] is the range, not an
  invented +/-X% pad ----
  Decision 0002 section 2 is explicit that Lens 1 (public-filer aggregate)
  is a strict subset of Lens 2 (total industry, public + private) by
  construction -- they are not meant to converge, and the gap between them
  is itself the informative output. That means the two lenses already ARE a
  real, evidence-grounded range: Lens 1 is a defensible floor ("at least
  this much economic activity is evidenced by real public financial
  disclosures"), Lens 2 is a defensible ceiling ("the government's own
  measured total for this crosswalked industry, public and private
  combined"). Synthesizing a symmetric +/-X% confidence band around a single
  point estimate -- the generic TAM-methodology default -- would inject a
  number with no basis in this project's actual collected data; using the
  two real, already-computed lenses as the range bounds does not. least()/
  greatest() (rather than a hardcoded lens1=low, lens2=high) keeps the range
  well-ordered even in the ratio > 100% edge case mart_market_sizing already
  flags via investigate_flag = 'investigate_crosswalk_or_segment_mismatch'.

  ---- primary_lens: which number is "the market", per decision 0002 section
  2's own coverage-ratio interpretation ----
  Decision 0002 is explicit that which lens should be presented as the
  headline depends on the coverage band, not a fixed convention:
  >70% public_company_dominated -> Lens 1 is a reasonably tight TAM proxy,
    lead with it.
  30-70% meaningful_private_share -> neither lens alone is "the market";
    both are material, present jointly.
  <30% private_company_dominated -> "the deliverable must lead with Lens 2
    as the total-industry figure and present Lens 1 only as the public-filer
    subset, not as the market" (decision 0002's own words) -- lead with
    Lens 2.
  no_lens2_data -> no government cross-check resolved for this SIC/year;
    Lens 1 is reported alone, explicitly flagged as uncorroborated.
  This column is a structured routing signal for Phase 8's dashboard and
  Phase 9's deliverable authoring to render the correct headline number --
  it does not itself contain narrative prose (that authoring is Phase 9's
  job, not this mart's).

  ---- confidence_tier: making the disclosed EDGAR_MAX_COMPANIES=25 sample
  cap (decision 0005's own carried-forward limitation) a live, dynamically
  computed input rather than a static disclosure that goes stale the moment
  someone raises the cap and re-runs the collector ----
  sample_coverage_ratio = filer_count (companies actually resolved with
  revenue in mart_market_sizing's Lens 1 for this fiscal year) / total
  distinct CIKs stg_edgar__sic_index discovered for this SIC (the full known
  EDGAR universe before EDGAR_MAX_COMPANIES capped how many got a full
  companyfacts pull). A low ratio is direct, real evidence that the pipeline
  under-sampled the known universe for this specific SIC/run -- exactly the
  real limitation this project's own Phase 6 task calls out by name, made
  falsifiable rather than asserted.

  Tier logic (stated explicitly so it is auditable, not a black box):
    LOW if any of: mart_market_sizing's own investigate_flag fired (crosswalk
      mismatch or comp set too narrow -- Phase 5's own data-quality signal
      overrides everything else); no Lens 2 cross-check resolved; fewer than
      5 filers contributed to Lens 1 (reusing decision 0002 section 3's own
      low-n bar); sample_coverage_ratio < 0.5 (resolved financials for less
      than half of the discovered EDGAR universe for this SIC).
    HIGH only if: filer_count >= 5 AND sample_coverage_ratio >= 0.9 AND no
      investigate_flag AND a Lens 2 cross-check exists.
    MODERATE otherwise -- the common middle case where the pipeline resolved
      a reasonable sample but not near-complete coverage.
  On this project's real, current data (SIC 7372, EDGAR_MAX_COMPANIES=25),
  this tier is expected to land LOW across every fiscal year -- verified
  live in docs/decisions/0006-...md, not asserted here.
#}
with sizing as (
    select * from {{ ref('mart_market_sizing') }}
),

sic_universe as (
    select
        sic,
        count(distinct cik) as sic_index_total_ciks
    from {{ ref('stg_edgar__sic_index') }}
    group by sic
),

joined as (
    select
        sz.*,
        su.sic_index_total_ciks,
        sz.filer_count / nullif(su.sic_index_total_ciks, 0) as sample_coverage_ratio,
        max(sz.fiscal_year) over (partition by sz.sic) as most_recent_fiscal_year_in_mart
    from sizing sz
    left join sic_universe su on su.sic = sz.sic
)

select
    sic,
    sic_description,
    fiscal_year,
    (fiscal_year = most_recent_fiscal_year_in_mart) as is_most_recent_fiscal_year,

    lens1_public_company_revenue,
    lens2_total_industry_receipts,
    filer_count,
    sic_index_total_ciks,
    sample_coverage_ratio,
    pct_segment_sourced,
    census_vintage_year,
    coverage_interpretation,
    public_market_coverage_ratio,
    investigate_flag,

    -- The stated TAM range: two real, already-computed lenses, not an
    -- invented confidence pad (see model doc block).
    least(lens1_public_company_revenue, coalesce(lens2_total_industry_receipts, lens1_public_company_revenue)) as tam_low,
    greatest(lens1_public_company_revenue, coalesce(lens2_total_industry_receipts, lens1_public_company_revenue)) as tam_high,

    case
        when lens2_total_industry_receipts is null then 'lens1_only_no_crosscheck'
        when coverage_interpretation = 'public_company_dominated' then 'lens1_public_filer_aggregate'
        when coverage_interpretation = 'meaningful_private_share' then 'both_lenses_material'
        when coverage_interpretation = 'private_company_dominated' then 'lens2_total_industry'
        else 'undetermined'
    end as primary_lens,

    -- Structured confidence drivers, disclosed individually (not just a
    -- final label) -- this project's standing "disclose the substitution,
    -- never hide it" pattern applied to the confidence tier itself.
    (investigate_flag is not null) as flagged_for_investigation,
    (lens2_total_industry_receipts is null) as no_government_crosscheck,
    (filer_count < 5) as thin_filer_count,
    (sample_coverage_ratio is null or sample_coverage_ratio < 0.5) as limited_sample_coverage,

    case
        when investigate_flag is not null then 'low'
        when lens2_total_industry_receipts is null then 'low'
        when filer_count < 5 then 'low'
        when sample_coverage_ratio is null or sample_coverage_ratio < 0.5 then 'low'
        when filer_count >= 5 and sample_coverage_ratio >= 0.9 then 'high'
        else 'moderate'
    end as confidence_tier

from joined

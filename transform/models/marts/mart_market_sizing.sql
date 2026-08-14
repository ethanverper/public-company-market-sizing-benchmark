{#
  "Market sizing" mart — decision 0002 section 2's two-lens TAM methodology,
  joining Lens 1 (bottom-up: mart_comp_financials' public-company revenue,
  aggregated by SIC code and fiscal year) against Lens 2 (top-down: BLS QCEW
  / Census Economic Census total-industry data, via the SIC<->NAICS
  crosswalk seed), and computing the named "Public Market Coverage" ratio
  between them. Grain: one row per (sic, fiscal_year) present in the matched
  comp-financials universe — every fiscal year, not just the latest, so
  downstream consumers (Phase 6/8/9) can pick "most recent complete year"
  themselves rather than this mart deciding it for them.

  Per decision 0002 section 2's own framing: Lens 1 and Lens 2 are NOT meant
  to converge (Lens 1 is a strict subset of Lens 2 by construction — public
  filers within all industry participants). A large gap is the informative
  output, not an error. This model computes the ratio and its interpretation
  band; it does not attempt to reconcile the two figures toward each other.

  Crosswalk resolution: a SIC code can split across multiple partial NAICS
  matches per the official concordance (e.g. SIC 7372 "Prepackaged Software"
  splits into NAICS 51121 "Software Publishing" and NAICS 334611 "Software
  Reproducing" — both partial). This model resolves to the single
  best-matching candidate per SIC using a documented, deterministic
  tie-break: prefer a "whole" concordance match over a "partial" one, then
  the most granular (longest) NAICS code, then lexically first — so the
  mart's (sic, fiscal_year) grain stays exactly one row even when the
  underlying concordance is one-to-many. On this project's real matched
  universe (SIC 7372), only one candidate (51121, Software Publishing)
  actually resolves against any collected downstream BLS/Census code, so
  this tie-break has not needed to fire in practice yet, but is real,
  deterministic logic, not a silent accident of join order.

  NAICS vintage/digit-count note: the crosswalk seed is the 1987-SIC-to-1997-
  NAICS official concordance (5/6-digit codes as of that vintage); BLS/Census
  raw tables use current (2017-vintage) NAICS codes, which can carry an extra
  trailing digit for the same real industry (51121 -> 511210). Matched via a
  bidirectional prefix comparison rather than exact equality — a disclosed,
  real source of matching imprecision on top of decision 0002 section 5's
  already-named SIC<->NAICS crosswalk imprecision, not a new one this model
  introduces silently.
#}
with lens1 as (
    select
        sic,
        fiscal_year,
        sum(revenue) as lens1_public_company_revenue,
        count(distinct cik) as filer_count,
        count(distinct case when revenue is not null then cik end) as filer_count_with_revenue,
        -- Phase 3's collector lands entity-total revenue only (decision 0003
        -- section 2's disclosed scope boundary: SEC's companyfacts API does
        -- not expose segment-axis-tagged facts) -- so, honestly, 0% of this
        -- sum is segment-sourced today. Landed explicitly rather than
        -- omitted, per decision 0002's own "disclosed data-quality metric,
        -- not hidden" requirement.
        0.0 as pct_segment_sourced
    from {{ ref('mart_comp_financials') }}
    where revenue is not null
    group by sic, fiscal_year
),

crosswalk_candidates as (
    select
        l.sic,
        l.fiscal_year,
        cw.naics as crosswalk_naics,
        cw.naics_title as crosswalk_naics_title,
        cw.match_type as crosswalk_match_type
    from lens1 l
    inner join {{ ref('stg_sic_naics_crosswalk') }} cw on cw.sic = l.sic
),

census_raw as (
    select distinct naics_code from {{ ref('stg_census__industry_receipts') }}
),

crosswalk_matched_census as (
    select
        cc.*,
        cr.naics_code as census_naics_code,
        row_number() over (
            partition by cc.sic, cc.fiscal_year
            order by
                case cc.crosswalk_match_type when 'whole' then 0 else 1 end,
                length(cc.crosswalk_naics) desc,
                cc.crosswalk_naics asc
        ) as rn
    from crosswalk_candidates cc
    inner join census_raw cr on cr.naics_code like (cc.crosswalk_naics || '%')
),

lens2_census as (
    select
        m.sic,
        m.fiscal_year,
        m.crosswalk_naics,
        m.crosswalk_naics_title,
        m.crosswalk_match_type,
        m.census_naics_code,
        r.vintage_year as census_vintage_year,
        r.receipts_usd as lens2_total_industry_receipts,
        r.establishments as census_establishments
    from crosswalk_matched_census m
    inner join {{ ref('stg_census__industry_receipts') }} r on r.naics_code = m.census_naics_code
    where m.rn = 1
),

bls_matched as (
    select
        cc.sic,
        cc.fiscal_year,
        cc.crosswalk_naics,
        b.resolved_industry_code,
        b.resolution_fell_back,
        b.annual_avg_estabs,
        b.annual_avg_emplvl,
        b.total_annual_wages,
        b.year as bls_year,
        row_number() over (
            partition by cc.sic, cc.fiscal_year
            order by
                iff(b.resolved_industry_code = cc.crosswalk_naics, 0, 1),
                length(b.resolved_industry_code) desc,
                b.year desc
        ) as rn
    from crosswalk_candidates cc
    inner join {{ ref('stg_bls__qcew_industry') }} b
        on (b.resolved_industry_code like (cc.crosswalk_naics || '%')
            or cc.crosswalk_naics like (b.resolved_industry_code || '%'))
        and b.own_code = '5'  -- Private ownership only -- decision 0002 Lens 2 is
                               -- "total receipts across all establishments, public
                               -- and private", i.e. the private-sector series;
                               -- OWN_CODE 1/2/3 are federal/state/local government
                               -- employment within the sector, not part of this
                               -- industry's private economic base.
),

lens2_bls_context as (
    select * from bls_matched where rn = 1
),

final as (
    select
        l.sic,
        c.sic_description,
        l.fiscal_year,
        l.lens1_public_company_revenue,
        l.filer_count,
        l.pct_segment_sourced,
        lc.crosswalk_naics,
        lc.crosswalk_naics_title,
        lc.crosswalk_match_type,
        lc.census_naics_code,
        lc.census_vintage_year,
        lc.lens2_total_industry_receipts,
        lc.census_establishments,
        lb.resolved_industry_code as bls_resolved_naics_code,
        lb.resolution_fell_back as bls_resolution_fell_back,
        lb.annual_avg_estabs as bls_annual_avg_establishments,
        lb.annual_avg_emplvl as bls_annual_avg_employment,
        lb.total_annual_wages as bls_total_annual_wages,
        lb.bls_year,
        l.lens1_public_company_revenue / nullif(lc.lens2_total_industry_receipts, 0)
            as public_market_coverage_ratio
    from lens1 l
    left join (select distinct sic, sic_description from {{ ref('mart_comp_financials') }}) c on c.sic = l.sic
    left join lens2_census lc on lc.sic = l.sic and lc.fiscal_year = l.fiscal_year
    left join lens2_bls_context lb on lb.sic = l.sic and lb.fiscal_year = l.fiscal_year
)

select
    sic,
    sic_description,
    fiscal_year,
    lens1_public_company_revenue,
    filer_count,
    pct_segment_sourced,
    crosswalk_naics,
    crosswalk_naics_title,
    crosswalk_match_type,
    census_naics_code,
    census_vintage_year,
    lens2_total_industry_receipts,
    census_establishments,
    bls_resolved_naics_code,
    bls_resolution_fell_back,
    bls_annual_avg_establishments,
    bls_annual_avg_employment,
    bls_total_annual_wages,
    bls_year,
    public_market_coverage_ratio,

    -- decision 0002 section 2's interpretation bands, computed as a
    -- disclosed label rather than left for a reader to eyeball the ratio.
    case
        when lens2_total_industry_receipts is null then 'no_lens2_data'
        when public_market_coverage_ratio > 0.70 then 'public_company_dominated'
        when public_market_coverage_ratio >= 0.30 then 'meaningful_private_share'
        else 'private_company_dominated'
    end as coverage_interpretation,

    -- decision 0002 section 2's "flag conditions requiring investigation
    -- before publishing, not silent pass-through". Non-trivial filer count
    -- threshold (5) reuses decision 0002 section 3's own "fewer than ~5
    -- filers is genuinely noisy" low-n bar, applied here to Lens 1's own
    -- filer count rather than inventing a new, unrelated number.
    case
        when lens2_total_industry_receipts is null then null
        when public_market_coverage_ratio > 1.00 then 'investigate_crosswalk_or_segment_mismatch'
        when public_market_coverage_ratio < 0.10 and filer_count >= 5 then 'investigate_comp_set_too_narrow'
        else null
    end as investigate_flag

from final

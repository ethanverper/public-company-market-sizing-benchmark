{#
  Thin pass-through over the `sic_naics_crosswalk` seed — the real Census
  Bureau 1987-SIC-to-1997-NAICS official concordance
  (census.gov/naics/concordances/1987_SIC_to_1997_NAICS.xls), decision 0002
  section 2's named "documented SIC<->NAICS crosswalk (Census's official
  concordance)" build artifact, not an implicit assumption. See
  seeds/sic_naics_crosswalk.csv's own header and this project's Phase 5
  decision record for exactly how it was derived and its known vintage/
  digit-count limitations relative to the 2017-vintage 6-digit NAICS codes
  BLS/Census's raw tables use.
#}
select
    sic,
    sic_title,
    naics,
    naics_title,
    match_type
from {{ ref('sic_naics_crosswalk') }}

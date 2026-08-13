-- MARKET_SIZING_DB.RAW — Phase 3 landing schema.
--
-- Created within MARKET_SIZING_DB (Phase 1's dedicated database) by the
-- MARKET_SIZING_READER role, which holds USAGE + CREATE SCHEMA on this
-- database (see docs/decisions/... Phase 1 roadmap entry and decision 0001).
-- Applied idempotently at collector startup by
-- market_sizing_common.snowflake_io.ensure_schema() — this file is the
-- documented, reviewable source of truth for that DDL, not hand-run once and
-- forgotten.
--
-- Design: land data as close to "raw" as practical while still applying the
-- one transformation that has to happen at collection time to be meaningful —
-- XBRL tag normalization (see market_sizing_common.xbrl_concepts). Nothing
-- observed is dropped: EDGAR_XBRL_FACTS carries every candidate-tag fact
-- considered for each canonical concept, flagged with which one the
-- normalization fallback actually chose (IS_RESOLVED_PRIMARY / RESOLUTION_RANK)
-- rather than silently keeping only the winner. Phase 5's dbt marts read this
-- table filtered to IS_RESOLVED_PRIMARY = TRUE as their normalized input,
-- with the full audit trail still queryable underneath.

CREATE SCHEMA IF NOT EXISTS MARKET_SIZING_DB.RAW;

-- One row per SEC-registered filer discovered while collecting a target SIC
-- code's universe (decision 0002, issue-tree node B1 — comp-set membership).
CREATE TABLE IF NOT EXISTS MARKET_SIZING_DB.RAW.EDGAR_COMPANIES (
    CIK                 NUMBER          NOT NULL,
    ENTITY_NAME         VARCHAR,
    SIC                 VARCHAR,
    SIC_DESCRIPTION     VARCHAR,
    FISCAL_YEAR_END     VARCHAR,        -- MMDD, e.g. "0926"
    CATEGORY            VARCHAR,        -- e.g. "Large accelerated filer"
    TICKERS             VARCHAR,        -- comma-joined; a company can have >1
    EXCHANGES           VARCHAR,
    SOURCE_URL          VARCHAR,
    INGESTED_AT         TIMESTAMP_NTZ   NOT NULL,
    PRIMARY KEY (CIK)
);

-- Discovery-layer landing for the SIC -> CIK universe (SEC's browse-edgar
-- Atom feed), kept separate from EDGAR_COMPANIES (which is the enriched
-- submissions-API metadata) so a raw re-run's discovery list is itself
-- auditable independent of enrichment success/failure per CIK.
CREATE TABLE IF NOT EXISTS MARKET_SIZING_DB.RAW.SEC_SIC_INDEX (
    SIC                 VARCHAR         NOT NULL,
    CIK                 NUMBER          NOT NULL,
    SOURCE_URL          VARCHAR,
    DISCOVERED_AT       TIMESTAMP_NTZ   NOT NULL
);

-- Long-form, tag-normalized XBRL facts. One row per (CIK, canonical concept,
-- candidate XBRL tag, fiscal period) actually observed — see
-- market_sizing_common.xbrl_concepts for the full normalization algorithm.
CREATE TABLE IF NOT EXISTS MARKET_SIZING_DB.RAW.EDGAR_XBRL_FACTS (
    CIK                     NUMBER          NOT NULL,
    CANONICAL_CONCEPT       VARCHAR         NOT NULL,   -- e.g. 'revenue', 'gross_profit'
    XBRL_TAG                VARCHAR         NOT NULL,   -- raw taxonomy tag as filed
    TAXONOMY                VARCHAR         NOT NULL DEFAULT 'us-gaap',
    UNIT                    VARCHAR         NOT NULL DEFAULT 'USD',
    RESOLUTION_RANK         NUMBER          NOT NULL,   -- 1 = most-preferred candidate tag that had data
    IS_RESOLVED_PRIMARY     BOOLEAN         NOT NULL,   -- TRUE = this tag won the fallback for this period
    PERIOD_START            DATE,                       -- NULL for instant (balance-sheet) concepts
    PERIOD_END              DATE            NOT NULL,
    FISCAL_YEAR_LABEL       NUMBER,                     -- SEC's 'fy' on the winning fact; see docstring caveat
    FISCAL_PERIOD_LABEL     VARCHAR,                    -- 'FY'
    VALUE                   FLOAT           NOT NULL,
    FORM                    VARCHAR         NOT NULL,   -- '10-K' / '10-K/A'
    ACCESSION_NUMBER        VARCHAR         NOT NULL,
    FILED_DATE              DATE            NOT NULL,
    FRAME                   VARCHAR,
    INGESTED_AT             TIMESTAMP_NTZ   NOT NULL
);

-- BLS QCEW (Quarterly Census of Employment and Wages) national annual
-- establishment-count / wage data — decision 0002 Lens 2 support, BLS half.
-- No API key required for this specific open-data endpoint (see
-- bls_census_collector.client for the live-verified detail); REQUESTED_*
-- columns preserve what was actually asked for versus what the fallback
-- hierarchy actually resolved to, since BLS's QCEW small-file API does not
-- publish every NAICS code at every aggregation level nationally (a real,
-- documented data-availability gap distinct from, but related to, the
-- SIC<->NAICS crosswalk problem — see docs/decisions/0003-...md).
CREATE TABLE IF NOT EXISTS MARKET_SIZING_DB.RAW.BLS_QCEW_INDUSTRY (
    REQUESTED_INDUSTRY_CODE     VARCHAR         NOT NULL,
    RESOLVED_INDUSTRY_CODE      VARCHAR         NOT NULL,
    RESOLUTION_FELL_BACK        BOOLEAN         NOT NULL,
    AREA_FIPS                   VARCHAR,
    OWN_CODE                    VARCHAR,
    AGGLVL_CODE                 VARCHAR,
    YEAR                        NUMBER          NOT NULL,
    QTR                         VARCHAR,
    ANNUAL_AVG_ESTABS           NUMBER,
    ANNUAL_AVG_EMPLVL           NUMBER,
    TOTAL_ANNUAL_WAGES          NUMBER,
    AVG_ANNUAL_PAY              NUMBER,
    DISCLOSURE_CODE             VARCHAR,
    SOURCE_URL                  VARCHAR,
    INGESTED_AT                 TIMESTAMP_NTZ   NOT NULL
);

-- Census Bureau receipts/establishment data (Economic Census / County
-- Business Patterns) — decision 0002 Lens 2's primary receipts source.
-- Requires CENSUS_API_KEY (see .env.example); Census's API now enforces a
-- key on every dataset this project uses (verified live while building this
-- collector — unauthenticated requests return an explicit "Missing Key"
-- response, not partial/degraded data), so this table is populated once a
-- real key is supplied.
CREATE TABLE IF NOT EXISTS MARKET_SIZING_DB.RAW.CENSUS_INDUSTRY_RECEIPTS (
    NAICS_CODE          VARCHAR         NOT NULL,
    NAICS_LABEL         VARCHAR,
    DATASET             VARCHAR         NOT NULL,   -- e.g. 'ecnbasic', 'cbp'
    VINTAGE_YEAR         NUMBER          NOT NULL,
    GEO_LEVEL            VARCHAR         NOT NULL,   -- 'us'
    RECEIPTS             NUMBER,                     -- RCPTOT, $ thousands per Census convention
    ESTABLISHMENTS        NUMBER,                     -- ESTAB
    EMPLOYEES             NUMBER,                     -- EMP
    ANNUAL_PAYROLL        NUMBER,                     -- PAYANN, $ thousands
    SOURCE_URL            VARCHAR,
    INGESTED_AT            TIMESTAMP_NTZ   NOT NULL
);

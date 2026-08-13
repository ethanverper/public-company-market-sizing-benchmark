"""Shared code for the Phase 3 collectors (`edgar_collector`, `bls_census_collector`):
environment/credential loading, the Snowflake raw-schema DDL + load helpers, and the
XBRL tag-normalization engine. See
docs/decisions/0003-phase3-collector-architecture-and-xbrl-normalization.md for the
design rationale behind each module.
"""

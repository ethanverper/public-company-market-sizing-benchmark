{#
  Default dbt behavior concatenates the profile's target schema with each
  model's custom +schema config (e.g. "TRANSFORM_staging"). This project
  wants clean, flat schema names — STAGING / INTERMEDIATE / MARTS / SEEDS —
  matching RAW's existing naming style (sql/001_raw_schema.sql), so this
  overrides the default to use the custom schema name directly whenever one
  is set, falling back to the profile's target schema only for models that
  don't set one.
#}
{% macro generate_schema_name(custom_schema_name, node) -%}
    {%- if custom_schema_name is none -%}
        {{ target.schema }}
    {%- else -%}
        {{ custom_schema_name | trim }}
    {%- endif -%}
{%- endmacro %}

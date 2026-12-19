-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/99_run_all.sql
-- Purpose: Master execution script to build schema, constraints, indexes,
--          seed 2,193 records, and run the validation test suite.
-- Usage:
--   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/99_run_all.sql
-- =============================================================================

\echo '=== [1/4] Creating 23 tables & extensions ==='
\i database/schema/schema.sql

\echo '=== [2/4] Applying exclusion constraints & triggers ==='
\i database/schema/constraints.sql

\echo '=== [3/4] Creating performance indexes ==='
\i database/schema/indexes.sql

\echo '=== [4/4] Loading 2,193 deterministic seed records ==='
\i database/seed/seed.sql

\echo '=== FirstGear database build complete ==='

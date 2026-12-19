-- =============================================================================
-- FirstGear - Driving School Management ERP
-- File: database/00_create_database.sql
-- Purpose: Create least-privilege application role and FirstGear database.
-- Usage: Run once as PostgreSQL superuser (e.g., postgres) connected to 'postgres' DB:
--   psql -U postgres -d postgres -f database/00_create_database.sql
-- =============================================================================

-- Create least-privilege application user if it does not already exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'firstgear_app') THEN
        CREATE ROLE firstgear_app WITH LOGIN PASSWORD 'firstgear2026'
            NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    END IF;
END
$$;

-- Create the database (must be run outside a transaction block)
SELECT 'CREATE DATABASE firstgear_erp OWNER firstgear_app ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'firstgear_erp')\gexec

-- Restrict public schema creation and grant explicit privileges to firstgear_app
\connect firstgear_erp

GRANT ALL PRIVILEGES ON DATABASE firstgear_erp TO firstgear_app;
GRANT USAGE, CREATE ON SCHEMA public TO firstgear_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO firstgear_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO firstgear_app;

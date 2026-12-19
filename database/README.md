# FirstGear (FirstGear) – PostgreSQL Database

## Overview
This directory contains the complete PostgreSQL 18 database implementation for **FirstGear – Driving School Management ERP**, consisting of **23 interconnected tables**, UUID primary keys, GiST exclusion constraints for conflict-free scheduling, a deterministic Python dataset generator, 38 demonstration SQL queries, ACID transaction demos, and a 5-file validation suite.

## Folder Structure
- `00_create_database.sql` — Creates the least-privilege `firstgear_app` role and `firstgear_erp` database.
- `99_run_all.sql` — Master script that builds schema, constraints, indexes, and loads seed data.
- `schema/` — `schema.sql` (23 tables), `constraints.sql` (GiST exclusion + triggers), `indexes.sql` (B-tree indexes).
- `migrations/` — Incremental migrations `001` through `012`.
- `seed/` — `generate_dataset.py`, `seed.sql`, and `generated/row_counts.json`.
- `queries/` — `basic_queries.sql`, `joins.sql`, `aggregations.sql`, `subqueries.sql`, `cte_queries.sql`, `window_functions.sql`, `analytics_queries.sql`, `transactions_demo.sql`.
- `tests/` — `relationship_tests.sql`, `constraint_tests.sql`, `booking_tests.sql`, `payment_tests.sql`, `analytics_tests.sql`.
- `diagrams/` — Mermaid ERD (`er_diagram.mmd`) and UML Class Diagram (`class_diagram.mmd`).
- `docs/` — Design, normalization, indexing, and judge preparation guides.

## Quick Setup (PostgreSQL 18)
1. Copy `.env.example` to `.env` and set strong local passwords (never commit `.env`).
2. Create the role and database as superuser:
   ```powershell
   psql -U postgres -d postgres -f database/00_create_database.sql
   ```
3. Build schema, constraints, indexes, and seed data:
   ```powershell
   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/99_run_all.sql
   ```
4. Run the validation test suite:
   ```powershell
   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/tests/relationship_tests.sql
   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/tests/constraint_tests.sql
   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/tests/booking_tests.sql
   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/tests/payment_tests.sql
   psql -U firstgear_app -d firstgear_erp -v ON_ERROR_STOP=1 -f database/tests/analytics_tests.sql
   ```

## Backup & Restore
- **Logical backup (custom compressed format):**
  ```powershell
  pg_dump -U firstgear_app -Fc -d firstgear_erp -f firstgear_backup.dump
  ```
- **Restore:**
  ```powershell
  pg_restore -U firstgear_app -d firstgear_erp --clean --if-exists firstgear_backup.dump
  ```

## Security Checklist
- Password hashes only (`password_hash`); plaintext passwords are never stored.
- Application connects as `firstgear_app` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`), never `postgres`.
- Backend (Node.js/Express) must use parameterized queries (`$1, $2`) to prevent SQL injection.

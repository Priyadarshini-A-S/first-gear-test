# GearUp 360 analytics data pipeline

Run commands from the `analytics` directory:

```powershell
python scripts/inspect_dataset.py
python scripts/clean_dataset.py
python -m unittest discover -s tests -v
```

The pipeline reads `data/raw/` only, preserves source files, and writes normalized
datasets to `data/cleaned/`. Invalid rows are retained in
`data/cleaned/rejected/` with their source row number and rejection reason.
Quality reports are written to `data/cleaned/reports/`.

`dataset_profile.json` captures observed column types, missing values, distinct
values, candidate keys, duplicate counts, and candidate relationships. Potential
identifiers that do not match a parent key are reported as unverified and are not
rejected. Current numeric-ID legacy datasets (including documents, invoices,
payroll, tests, fines, and vehicle expenses) do not match the UUID-based
operational tables, so their proposed joins need source-system/schema
confirmation.

Quality metrics use these definitions:

- **Completeness:** populated source cells divided by all source cells. Optional
  missing values lower completeness but do not alone invalidate a row.
- **Validity:** accepted rows divided by source rows after parsing, domain,
  relationship, and booking-conflict validation.
- **Uniqueness:** distinct non-missing candidate primary-key values divided by
  source rows.
- **Referential integrity:** matched values divided by rows evaluated against
  verified relationships. Unverified candidate relationships are excluded; a
  dataset with no verified relationship reports `N/A`.

Status categories are normalized to uppercase. A category outside the observed
values for the validated payment, invoice, payroll, fine, or booking status
fields is retained in rejected output for review rather than silently coerced.

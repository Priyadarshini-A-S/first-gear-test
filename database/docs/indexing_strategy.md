# Indexing & Concurrency Strategy

## 1. B-Tree Indexes
- **Foreign Keys:** PostgreSQL does not auto-create indexes on FK columns; we index `enrollments(learner_id, course_id)`, `bookings(learner_id, instructor_id, vehicle_id)`, `payments(learner_id, enrollment_id)`, `invoices(enrollment_id)`, `maintenance(vehicle_id)`, etc. to accelerate joins and `ON DELETE RESTRICT` checks.
- **Composite Operational Filters:**
  - `bookings(booking_status, start_time)` for upcoming dispatch schedules.
  - `payments(payment_status, payment_date)` for revenue dashboards and pending collections.
  - `invoices(invoice_status, due_date)` for overdue invoice alerts.

## 2. GiST Exclusion Indexes (`btree_gist`)
- `excl_bookings_instructor_overlap`: `EXCLUDE USING gist (instructor_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&) WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'))`
- `excl_bookings_vehicle_overlap`: `EXCLUDE USING gist (vehicle_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&) WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'))`
- **Why:** Prevents race conditions where two concurrent API requests book the same instructor or vehicle at overlapping times—something application-level `SELECT` checks alone cannot guarantee under concurrency.

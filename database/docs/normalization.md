# Normalization & Historical Snapshots

## 1. First Normal Form (1NF)
- Every column holds atomic values (e.g., `users.full_name`, `vehicles.registration_number`), each table has a UUID primary key, and there are no repeating column groups.
- `lesson_records.skill_scores` uses `JSONB` intentionally for flexible rubric dimensions (`steering`, `braking`, `mirrors`, `clutch`) without requiring schema migrations when new rubric items are added.

## 2. Second Normal Form (2NF)
- All tables use single-column UUID primary keys, eliminating partial dependencies on composite keys.
- Junction/event tables (`enrollments`, `bookings`, `learner_feedback`) depend entirely on their respective primary keys.

## 3. Third Normal Form (3NF)
- Non-key attributes depend only on the primary key:
  - Role names are centralized in `roles` (`users.role_id` FK) rather than repeated text in `users`.
  - Course pricing/duration live in `courses`, separate from `enrollments`.
  - Vehicle details live in `vehicles`, separate from `maintenance`, `vehicle_expenses`, and `traffic_fines`.

## 4. Intentional Historical Snapshots (Controlled Denormalization)
Certain columns are deliberately copied at transaction time so future master-data edits never rewrite financial or legal history:
- `enrollments.agreed_price` and `enrollments.total_lessons` snapshot `courses` at enrollment time.
- `payroll.hourly_rate`, `overtime_rate`, `gross_amount`, and `net_amount` snapshot rates at pay-period close.
- `invoices.school_fee`, `gst_rate`, `gst_amount`, and `total_amount` preserve exact tax-filing figures.

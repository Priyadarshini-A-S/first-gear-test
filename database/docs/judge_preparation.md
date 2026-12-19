# Hackathon Judge Preparation – 24 Technical Q&As

1. **Why did you choose PostgreSQL?**
   PostgreSQL provides strict ACID compliance, native `UUID` generation (`gen_random_uuid()`), `NUMERIC(12,2)` exact financial arithmetic, `JSONB` for flexible skill rubrics, and `btree_gist` exclusion constraints to prevent double-bookings at the engine level.
2. **Why UUID instead of SERIAL/BIGSERIAL?**
   UUIDs prevent sequential ID guessing/enumeration in REST APIs, allow safe distributed ID generation, and keep all 23 tables consistent without mixing integer and UUID FKs.
3. **Explain the FirstGear database architecture.**
   23 tables grouped into 6 modules: Access/Profiles (`roles`, `users`, `learners`, `instructors`), Courses/Admissions (`courses`, `enquiries`, `enrollments`), Scheduling/Training (`vehicles`, `bookings`, `booking_actual_times`, `lesson_records`, `learner_feedback`), Instructor HR (`instructor_analytics_profile`, `instructor_attendance`, `payroll`), Compliance (`documents`, `licences`, `test_results`), and Fleet/Finance (`maintenance`, `vehicle_expenses`, `traffic_fines`, `payments`, `invoices`).
4. **Explain the ER diagram.**
   `roles` 1:N `users`; `users` 1:1 `learners` and 1:1 `instructors`; `bookings` connects `learners`, `instructors`, and `vehicles` (N:1 each) and extends 1:1 to `booking_actual_times` and `lesson_records`.
5. **What is normalization?**
   Structuring tables to eliminate redundant data and update/insert/delete anomalies.
6. **How did you achieve 3NF?**
   Every non-key column depends solely on its table's UUID PK (e.g., `roles` separated from `users`, `courses` separated from `enrollments`), while intentionally snapshotting historical financial values (`agreed_price`, `payroll` rates, `invoices`).
7. **What is referential integrity?**
   Every FK must reference an existing parent UUID, enforced by PostgreSQL `FOREIGN KEY` constraints.
8. **What happens when a referenced record is deleted?**
   Financial and historical tables use `ON DELETE RESTRICT` so PostgreSQL blocks deletion; 1:1 extension tables (`booking_actual_times`, `instructor_analytics_profile`) use `ON DELETE CASCADE`.
9. **How do you prevent duplicate bookings?**
   `CHECK (end_time > start_time)` plus GiST exclusion constraints on `bookings`.
10. **How do you prevent simultaneous instructor bookings?**
    `excl_bookings_instructor_overlap` (`EXCLUDE USING gist (instructor_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&) WHERE (booking_status IN ('SCHEDULED', 'CONFIRMED'))`).
11. **How do you prevent simultaneous vehicle bookings?**
    `excl_bookings_vehicle_overlap` on `(vehicle_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&)` for active statuses.
12. **Explain ACID properties using payment processing.**
    Atomicity: payment insert + enrollment lock succeed or roll back together. Consistency: `CHECK (amount > 0)` and FK constraints always hold. Isolation: `FOR UPDATE` prevents concurrent balance race conditions. Durability: committed payments persist in WAL even after a crash.
13. **How do you calculate payroll?**
    `gross_amount = ROUND((regular_hours * hourly_rate) + (overtime_hours * overtime_rate) + bonus_amount, 2)` and `net_amount = gross_amount - deduction_amount`, enforced by `CHECK` constraints and `UNIQUE (instructor_id, pay_period_start, pay_period_end)`.
14. **How do you calculate revenue?**
    `SUM(amount) FROM payments WHERE payment_status = 'SUCCESS'`, explicitly excluding `PENDING`, `FAILED`, and `REFUNDED`.
15. **How do you track learner progress?**
    `enrollments.completed_lessons / enrollments.total_lessons` (constrained `completed_lessons <= total_lessons`), backed by `lesson_records.skill_scores` (`JSONB`).
16. **How do you handle failed payments?**
    Stored with `payment_status = 'FAILED'` to preserve audit history, excluded from revenue aggregations.
17. **How do you handle concurrent transactions?**
    Row-level locks (`SELECT ... FOR UPDATE`), `SAVEPOINT`, and GiST index-level exclusion locking inside PostgreSQL.
18. **What indexes did you create and why?**
    B-tree indexes on all join FKs and composite status/date filters (`bookings(booking_status, start_time)`, `payments(payment_status, payment_date)`), plus GiST indexes for booking range exclusions.
19. **Difference between an index and a constraint?**
    A constraint enforces a data integrity rule (`UNIQUE`, `CHECK`, `EXCLUDE`); an index is a data structure (`B-tree`, `GiST`) that speeds up lookups and often backs `UNIQUE`/`EXCLUDE` constraints.
20. **How do you prevent SQL injection?**
    Parameterized queries (`$1, $2`) in the Node.js `pg` driver—never string concatenation.
21. **How would you scale this database?**
    Connection pooling (PgBouncer), read replicas for analytics queries, and range partitioning `bookings`/`payments`/`instructor_attendance` by year/month as volume grows.
22. **How do you back up and restore data?**
    `pg_dump -Fc` for compressed logical backups and `pg_restore` for recovery, documented in `database/README.md`.
23. **Why are some relationships 1:1 and others 1:N?**
    1:1 (`users` -> `learners`, `bookings` -> `booking_actual_times`, `instructors` -> `instructor_analytics_profile`) separates optional/sensitive/analytics attributes cleanly; 1:N (`learners` -> `bookings`, `vehicles` -> `maintenance`) models recurring events.
24. **How do you ensure data consistency across modules?**
    Foreign keys, `CHECK` constraints, `UNIQUE` constraints, GiST exclusion constraints, and `trg_validate_learner_feedback` enforcing cross-table agreement between `learner_feedback`, `lesson_records`, and `bookings`.

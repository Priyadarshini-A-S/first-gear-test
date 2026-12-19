# FirstGear / GearUp 360 — Database Inspection Report (Option B)

> **Status:** Option B selected (Database Documentation Only — no backend code implemented yet).  
> **Reference Repo:** `https://github.com/Rukshana-S/-FirstGear-Driving-School` (cloned read-only at `C:\Backend\reference-repo`)  
> **Verified Commit Hashes (2nd Inspection):**
> - `origin/main`: `e9d1c4b` (up to date — 23 CSV files in `analytics/data/raw/`, 27-byte `README.md`)
> - `origin/feature/analytics-ai`: `3dd13c4` (identical file tree to `main`; no Python code or API server)
> - `origin/feature/database-schema`: `899ed8f` (27 files in `database/` + `.env.example` — **all 0 bytes / empty**)

---

## Decision Summary: Why Option B Was Triggered

A second `git fetch --all --prune` and `git pull --ff-only origin main` confirmed **no new commits** on any branch:
1. All SQL files (`database/schema/schema.sql`, `constraints.sql`, `indexes.sql`, `migrations/001`–`012`, `seed/seed.sql`, `tests/*.sql`) on `feature/database-schema` remain **0-byte empty placeholders**.
2. The 23 CSV files in `analytics/data/raw/` belong to **two incompatible dataset designs**:
   - **Group A (16 CSVs):** Coherent GearUp 360 dataset using **UUID** primary/foreign keys and **UPPERCASE** status/role values. **100% FK integrity (0 orphan rows).**
   - **Group B (7 CSVs):** Small illustrative sample CSVs using **integer** IDs (`101`, `201`, `301`, `501`, `701`, `801`) and **lowercase** enum values. They **do not link** to Group A.

Per your decision rule, **Option B** is now active:
- **MVP database reference:** Group A (16 coherent UUID-based tables).
- **Excluded from MVP:** Group B (7 incompatible integer-ID sample CSVs).
- **Role model:** `ADMIN`, `STAFF`, `INSTRUCTOR`, `LEARNER` (from `users.csv`).

---

## A. Table Inventory

### Included in MVP (Group A — 16 Tables)

| # | Table Name | Category | Rows | Observed Primary Key |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `users` | Base (Auth) | 135 | `id` (UUID) |
| 2 | `learners` | Base | 120 | `id` (UUID) |
| 3 | `instructors` | Base | 10 | `id` (UUID) |
| 4 | `courses` | Base | 4 | `id` (UUID) |
| 5 | `enquiries` | Base | 160 | `id` (UUID) |
| 6 | `enrollments` | Base | 120 | `id` (UUID) |
| 7 | `vehicles` | Base | 18 | `id` (UUID) |
| 8 | `bookings` | Base | 500 | `id` (UUID) |
| 9 | `lesson_records` | Base | 276 | `id` (UUID) |
| 10 | `payments` | Base | 186 | `id` (UUID) |
| 11 | `licences` | Base | 90 | `id` (UUID) |
| 12 | `maintenance` | Base | 55 | `id` (UUID) |
| 13 | `instructor_analytics_profile` | Analytics Add-on | 10 | `instructor_id` (UUID, also FK → `instructors.id`) |
| 14 | `instructor_attendance` | Analytics Add-on | 300 | `id` (UUID) |
| 15 | `booking_actual_times` | Analytics Add-on | 500 | `booking_id` (UUID, also FK → `bookings.id`) |
| 16 | `learner_feedback` | Analytics Add-on | 276 | `id` (UUID) |

### Excluded from MVP (Group B — 7 Incompatible Sample CSVs)

| CSV File | Rows | Reason Excluded |
| :--- | :---: | :--- |
| `roles.csv` | 6 | Integer `role_id`; lists 6 lowercase roles (`admin`, `receptionist`, `instructor`, `learner`, `parent`, `accountant`) conflicting with `users.role` |
| `documents.csv` | 5 | Integer `document_id`, `learner_id` (`101..104`), `verified_by_user_id` (`2`); no matching UUID users/learners |
| `invoices.csv` | 4 | Integer `invoice_id`, `enrollment_id` (`501..504`); lowercase statuses |
| `payroll.csv` | 4 | Integer `payroll_id`, `instructor_id` (`201..204`); lowercase statuses |
| `test_results.csv` | 4 | Integer `test_result_id`, `learner_id` (`101..104`), `licence_id` (`801..804`); lowercase enums |
| `traffic_fines.csv` | 4 | Integer `fine_id`, `vehicle_id` (`301..303`), `instructor_id` (`201..203`), `booking_id` (`701..704`) |
| `vehicle_expenses.csv` | 5 | Integer `expense_id`, `vehicle_id` (`301..305`); lowercase types |

---

## B. Column Details (Observed CSV vs. Recommended PostgreSQL DDL)

> **Important distinction:** Because `schema.sql` is empty, **Observed** columns reflect facts directly verified from the CSV files. **Recommended** items (types precision, `NOT NULL`, `UNIQUE`, `CHECK`, `DEFAULT`, `FOREIGN KEY`) are proposed PostgreSQL rules to be finalized in Phase 3 SQL DDL after your approval.

### 1. `users` (135 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 135 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | TEXT | 0 | 135 | — | `TEXT NOT NULL` |
| `email` | TEXT | 0 | 135 | — | `TEXT NOT NULL UNIQUE` |
| `password_hash` | TEXT | 0 | 1 (`REPLACE_WITH_REAL_HASH`) | — | `TEXT NOT NULL` (replace placeholder with `bcryptjs` hash during seeding) |
| `role` | TEXT | 0 | 4 | — | `TEXT NOT NULL CHECK (role IN ('ADMIN','STAFF','INSTRUCTOR','LEARNER'))` |
| `phone` | TEXT | 0 | 135 | — | `TEXT NOT NULL UNIQUE` (verify if uniqueness is desired for demo) |

### 2. `learners` (120 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 120 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | UUID | 0 | 120 | FK → `users.id` (120/120 matched) | `UUID NOT NULL UNIQUE REFERENCES users(id)` |
| `dob` | DATE | 0 | 120 | — | `DATE NOT NULL` |
| `address` | TEXT | 0 | 8 | — | `TEXT NOT NULL` |
| `guardian_name` | TEXT | 96 | 24 | — | `TEXT` (nullable — optional for adults) |
| `guardian_phone` | TEXT | 96 | 24 | — | `TEXT` (nullable — optional for adults) |

### 3. `instructors` (10 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 10 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | UUID | 0 | 10 | FK → `users.id` (10/10 matched) | `UUID NOT NULL UNIQUE REFERENCES users(id)` |
| `gender` | TEXT | 0 | 2 | — | `TEXT CHECK (gender IN ('MALE','FEMALE'))` (or allow `'OTHER'` if needed) |
| `qualification` | TEXT | 0 | 3 | — | `TEXT NOT NULL` (observed values: `'LMV'`, `'MCWG'`, `'LMV,MCWG'`) |
| `status` | TEXT | 0 | 2 | — | `TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ON_LEAVE'))` |

### 4. `courses` (4 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 4 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | TEXT | 0 | 4 | — | `TEXT NOT NULL UNIQUE` |
| `price` | INTEGER | 0 | 4 | — | `NUMERIC(10,2) NOT NULL CHECK (price >= 0)` |
| `vehicle_type` | TEXT | 0 | 2 | — | `TEXT NOT NULL CHECK (vehicle_type IN ('CAR','TWO_WHEELER'))` |
| `total_lessons` | INTEGER | 0 | 3 | — | `INTEGER NOT NULL CHECK (total_lessons > 0)` |
| `lesson_duration` | INTEGER | 0 | 3 | — | `INTEGER NOT NULL CHECK (lesson_duration > 0)` (minutes) |

Observed rows in `courses.csv`:
- `Two-Wheeler Training` — ₹3,500 | `TWO_WHEELER` | 10 lessons | 30 min
- `Car Learner` — ₹7,500 | `CAR` | 20 lessons | 45 min
- `Car + Licence` — ₹10,500 | `CAR` | 20 lessons | 45 min
- `Refresher Lesson` — ₹700 | `CAR` | 1 lesson | 60 min

### 5. `enquiries` (160 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 160 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | TEXT | 0 | 160 | — | `TEXT NOT NULL` |
| `phone` | TEXT | 0 | 160 | — | `TEXT NOT NULL` |
| `course_id` | UUID | 0 | 4 | FK → `courses.id` (160/160 matched) | `UUID NOT NULL REFERENCES courses(id)` |
| `source` | TEXT | 0 | 5 | — | `TEXT NOT NULL CHECK (source IN ('CALL','REFERRAL','WALK_IN','WEBSITE','WHATSAPP'))` |
| `status` | TEXT | 0 | 5 | — | `TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','CONTACTED','TRIAL_BOOKED','CONVERTED','LOST'))` |

### 6. `enrollments` (120 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 120 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `learner_id` | UUID | 0 | 120 | FK → `learners.id` (120/120 matched) | `UUID NOT NULL REFERENCES learners(id)` |
| `course_id` | UUID | 0 | 4 | FK → `courses.id` (120/120 matched) | `UUID NOT NULL REFERENCES courses(id)` |
| `enrolled_at` | DATE | 0 | 83 | — | `DATE NOT NULL DEFAULT CURRENT_DATE` |
| `total_lessons` | INTEGER | 0 | 3 | — | `INTEGER NOT NULL CHECK (total_lessons > 0)` |
| `completed_lessons` | INTEGER | 0 | 21 | — | `INTEGER NOT NULL DEFAULT 0 CHECK (completed_lessons >= 0 AND completed_lessons <= total_lessons)` |
| `agreed_price` | INTEGER | 0 | 4 | — | `NUMERIC(10,2) NOT NULL CHECK (agreed_price >= 0)` |
| `status` | TEXT | 0 | 3 | — | `TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','PAUSED','COMPLETED'))` |

### 7. `vehicles` (18 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 18 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `registration_number` | TEXT | 0 | 18 | — | `TEXT NOT NULL UNIQUE` |
| `vehicle_type` | TEXT | 0 | 2 | — | `TEXT NOT NULL CHECK (vehicle_type IN ('CAR','TWO_WHEELER'))` |
| `model` | TEXT | 0 | 5 | — | `TEXT NOT NULL` |
| `status` | TEXT | 0 | 2 | — | `TEXT NOT NULL DEFAULT 'IN_SERVICE' CHECK (status IN ('IN_SERVICE','MAINTENANCE'))` |
| `insurance_expiry` | DATE | 0 | 18 | — | `DATE NOT NULL` |

### 8. `bookings` (500 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 500 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `learner_id` | UUID | 0 | 118 | FK → `learners.id` (500/500 matched) | `UUID NOT NULL REFERENCES learners(id)` |
| `instructor_id` | UUID | 0 | 9 | FK → `instructors.id` (500/500 matched) | `UUID NOT NULL REFERENCES instructors(id)` |
| `vehicle_id` | UUID | 0 | 16 | FK → `vehicles.id` (500/500 matched) | `UUID NOT NULL REFERENCES vehicles(id)` |
| `start_at` | TIMESTAMP | 0 | 473 | — | `TIMESTAMP NOT NULL` |
| `end_at` | TIMESTAMP | 0 | 476 | — | `TIMESTAMP NOT NULL CHECK (end_at > start_at)` |
| `status` | TEXT | 0 | 4 | — | `TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','COMPLETED','CANCELLED_EARLY','CANCELLED_LATE'))` |

### 9. `lesson_records` (276 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 276 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `booking_id` | UUID | 0 | 276 | FK → `bookings.id` (276/276 matched) | `UUID NOT NULL UNIQUE REFERENCES bookings(id)` (prevents duplicate lesson per booking) |
| `instructor_id` | UUID | 0 | 9 | FK → `instructors.id` (276/276 matched) | `UUID NOT NULL REFERENCES instructors(id)` |
| `topics` | TEXT | 0 | 193 | — | `TEXT NOT NULL` |
| `skill_scores` | JSONB | 0 | 222 | — | `JSONB NOT NULL` (keys: `vehicle_control`, `steering`, `road_awareness`, `parking`, values 1–5) |
| `remarks` | TEXT | 0 | 5 | — | `TEXT` |
| `rating` | INTEGER | 0 | 4 | — | `INTEGER CHECK (rating BETWEEN 1 AND 5)` |

### 10. `payments` (186 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 186 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `learner_id` | UUID | 0 | 120 | FK → `learners.id` (186/186 matched) | `UUID NOT NULL REFERENCES learners(id)` |
| `enrollment_id` | UUID | 0 | 120 | FK → `enrollments.id` (186/186 matched) | `UUID NOT NULL REFERENCES enrollments(id)` |
| `amount` | NUMERIC | 0 | 119 | — | `NUMERIC(10,2) NOT NULL CHECK (amount > 0)` |
| `method` | TEXT | 0 | 3 | — | `TEXT NOT NULL CHECK (method IN ('CARD','CASH','UPI'))` |
| `status` | TEXT | 0 | 2 | — | `TEXT NOT NULL CHECK (status IN ('SUCCESS','FAILED'))` |
| `payment_date` | TIMESTAMP | 0 | 109 | — | `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP` |

### 11. `licences` (90 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 90 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `learner_id` | UUID | 0 | 90 | FK → `learners.id` (90/90 matched) | `UUID NOT NULL REFERENCES learners(id)` (currently 1:1 in CSV; consider whether learners may hold multiple licence types later) |
| `licence_number` | TEXT | 0 | 90 | — | `TEXT NOT NULL UNIQUE` |
| `issue_date` | DATE | 0 | 83 | — | `DATE` (nullable if not yet issued) |
| `expiry_date` | DATE | 0 | 83 | — | `DATE` (add check `expiry_date >= issue_date` when both present) |
| `test_date` | DATE | 0 | 79 | — | `DATE` (keep nullable for `NOT_BOOKED` in live app) |
| `test_result` | TEXT | 0 | 4 | — | `TEXT NOT NULL DEFAULT 'NOT_BOOKED' CHECK (test_result IN ('NOT_BOOKED','PENDING','PASS','FAIL'))` |

### 12. `maintenance` (55 rows)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 55 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `vehicle_id` | UUID | 0 | 18 | FK → `vehicles.id` (55/55 matched) | `UUID NOT NULL REFERENCES vehicles(id)` |
| `description` | TEXT | 0 | 6 | — | `TEXT NOT NULL` |
| `cost` | NUMERIC | 0 | 55 | — | `NUMERIC(10,2) NOT NULL CHECK (cost >= 0)` |
| `service_date` | DATE | 0 | 52 | — | `DATE NOT NULL` |
| `status` | TEXT | 0 | 3 | — | `TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','IN_PROGRESS','COMPLETED'))` |

### 13. `instructor_analytics_profile` (10 rows — Analytics Add-on)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `instructor_id` | UUID | 0 | 10 | PK, FK → `instructors.id` (10/10 matched) | `UUID PRIMARY KEY REFERENCES instructors(id)` |
| `monthly_salary` | INTEGER | 0 | 6 | — | `NUMERIC(10,2) CHECK (monthly_salary >= 0)` |
| `experience_years` | INTEGER | 0 | 7 | — | `INTEGER CHECK (experience_years >= 0)` |
| `employment_status` | TEXT | 0 | 2 | — | `TEXT NOT NULL CHECK (employment_status IN ('ACTIVE','ON_LEAVE'))` |
| `weekly_working_hours` | INTEGER | 0 | 5 | — | `INTEGER CHECK (weekly_working_hours > 0)` |
| `joined_date` | DATE | 0 | 10 | — | `DATE NOT NULL` |

### 14. `instructor_attendance` (300 rows — Analytics Add-on)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 300 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `instructor_id` | UUID | 0 | 10 | FK → `instructors.id` (300/300 matched) | `UUID NOT NULL REFERENCES instructors(id)` |
| `attendance_date` | DATE | 0 | 30 | — | `DATE NOT NULL` (recommend `UNIQUE (instructor_id, attendance_date)`) |
| `status` | TEXT | 0 | 4 | — | `TEXT NOT NULL CHECK (status IN ('PRESENT','ABSENT','LEAVE','HALF_DAY'))` |
| `check_in` | TIME | 24 | 16 | — | `TIME` (nullable — matches 12 `ABSENT` + 12 `LEAVE` rows) |
| `check_out` | TIME | 24 | 32 | — | `TIME` (nullable — matches 12 `ABSENT` + 12 `LEAVE` rows) |

### 15. `booking_actual_times` (500 rows — Analytics Add-on)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `booking_id` | UUID | 0 | 500 | PK, FK → `bookings.id` (500/500 matched) | `UUID PRIMARY KEY REFERENCES bookings(id)` |
| `actual_start_at` | TIMESTAMP | 0 | 490 | — | `TIMESTAMP` (nullable for cancelled/upcoming in live app) |
| `actual_end_at` | TIMESTAMP | 0 | 493 | — | `TIMESTAMP` |
| `actual_duration_minutes` | INTEGER | 0 | 9 | — | `INTEGER CHECK (actual_duration_minutes >= 0)` |
| `instructor_attended` | BOOLEAN | 0 | 2 | — | `BOOLEAN NOT NULL` |

### 16. `learner_feedback` (276 rows — Analytics Add-on)
| Column | Observed Type | Observed Nulls | Observed Distinct | PK / FK | Recommended PostgreSQL Definition / Constraints |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | UUID | 0 | 276 | PK | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| `lesson_record_id` | UUID | 0 | 276 | FK → `lesson_records.id` (276/276 matched) | `UUID NOT NULL UNIQUE REFERENCES lesson_records(id)` |
| `booking_id` | UUID | 0 | 276 | FK → `bookings.id` (276/276 matched) | `UUID NOT NULL UNIQUE REFERENCES bookings(id)` |
| `learner_id` | UUID | 0 | 112 | FK → `learners.id` (276/276 matched) | `UUID NOT NULL REFERENCES learners(id)` |
| `instructor_id` | UUID | 0 | 9 | FK → `instructors.id` (276/276 matched) | `UUID NOT NULL REFERENCES instructors(id)` |
| `rating` | INTEGER | 0 | 5 | — | `INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5)` |
| `feedback_comment` | TEXT | 0 | 6 | — | `TEXT` |
| `submitted_at` | TIMESTAMP | 0 | 270 | — | `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP` |

---

## C. Verified Relationships (Group A)

### One-to-One (1:1 in observed data)
- `users.id` ↔ `learners.user_id` (120 matched, max 1 learner per user)
- `users.id` ↔ `instructors.user_id` (10 matched, max 1 instructor per user)
- `instructors.id` ↔ `instructor_analytics_profile.instructor_id` (10 matched, max 1)
- `bookings.id` ↔ `lesson_records.booking_id` (276 matched, max 1)
- `bookings.id` ↔ `booking_actual_times.booking_id` (500 matched, max 1)
- `lesson_records.id` ↔ `learner_feedback.lesson_record_id` (276 matched, max 1)
- `bookings.id` ↔ `learner_feedback.booking_id` (276 matched, max 1)
- `learners.id` ↔ `enrollments.learner_id` (120 matched, max 1 in CSV — **design as 1:N** so learners can enroll in multiple courses over time)
- `learners.id` ↔ `licences.learner_id` (90 matched, max 1 in CSV — **design as 1:N** if supporting multiple licence classes)

### One-to-Many (1:N)
- `courses.id` → `enquiries.course_id` (160 enquiries across 4 courses)
- `courses.id` → `enrollments.course_id` (120 enrollments across 4 courses)
- `learners.id` → `bookings.learner_id` (max 12 bookings/learner)
- `instructors.id` → `bookings.instructor_id` (max 66 bookings/instructor)
- `vehicles.id` → `bookings.vehicle_id` (max 52 bookings/vehicle)
- `instructors.id` → `lesson_records.instructor_id` (max 37 lessons/instructor)
- `learners.id` → `payments.learner_id` (max 3 payments/learner)
- `enrollments.id` → `payments.enrollment_id` (max 3 payments/enrollment)
- `vehicles.id` → `maintenance.vehicle_id` (max 8 records/vehicle)
- `instructors.id` → `instructor_attendance.instructor_id` (30 days × 10 instructors)
- `learners.id` → `learner_feedback.learner_id` (max 7 feedback rows/learner)
- `instructors.id` → `learner_feedback.instructor_id` (max 37 feedback rows/instructor)

*(No junction tables / explicit M:N relationships exist in Group A.)*

---

## D. Observed Enum & Status Values

| Table.Column | Observed Values & Counts |
| :--- | :--- |
| `users.role` | `ADMIN` (1), `STAFF` (4), `INSTRUCTOR` (10), `LEARNER` (120) |
| `instructors.gender` | `MALE`, `FEMALE` |
| `instructors.qualification` | `LMV`, `MCWG`, `LMV,MCWG` (comma-separated string) |
| `instructors.status` | `ACTIVE` (9), `ON_LEAVE` (1) |
| `instructor_analytics_profile.employment_status` | `ACTIVE`, `ON_LEAVE` |
| `courses.vehicle_type` | `CAR`, `TWO_WHEELER` |
| `vehicles.vehicle_type` | `CAR` (12), `TWO_WHEELER` (6) |
| `vehicles.status` | `IN_SERVICE` (16), `MAINTENANCE` (2) |
| `enquiries.source` | `CALL`, `REFERRAL`, `WALK_IN`, `WEBSITE`, `WHATSAPP` |
| `enquiries.status` | `NEW` (16), `CONTACTED` (22), `TRIAL_BOOKED` (18), `CONVERTED` (90), `LOST` (14) |
| `enrollments.status` | `ACTIVE` (109), `PAUSED` (10), `COMPLETED` (1) |
| `bookings.status` | `SCHEDULED` (131), `COMPLETED` (276), `CANCELLED_EARLY` (56), `CANCELLED_LATE` (37) |
| `payments.method` | `CARD` (67), `UPI` (64), `CASH` (55) |
| `payments.status` | `SUCCESS` (177), `FAILED` (9) |
| `licences.test_result` | `PENDING` (32), `PASS` (23), `FAIL` (18), `NOT_BOOKED` (17) |
| `maintenance.status` | `IN_PROGRESS` (20), `COMPLETED` (18), `SCHEDULED` (17) |
| `instructor_attendance.status` | `PRESENT` (268), `ABSENT` (12), `LEAVE` (12), `HALF_DAY` (8) |

---

## E. Database-Dependent Business Rules & Synthetic Data Caveats

### Verified Consistency in Group A
- **Booking overlaps (active only, excluding `CANCELLED_*`):** 0 learner overlaps, 0 instructor overlaps, 0 vehicle overlaps.
- **Booking status vs. asset status:** 0 bookings assigned to `MAINTENANCE` vehicles; 0 bookings assigned to `ON_LEAVE` instructors.
- **Vehicle type compatibility:** 0 mismatches between `vehicles.vehicle_type` and learner's course `vehicle_type`.
- **Booking durations:** Strictly `30`, `45`, or `60` minutes (matches `courses.lesson_duration`).
- **Operating hours:** Earliest start `06:00`, latest end `19:45` (fits 6 AM–8 PM MVP rule).
- **Lesson records:** All 276 link to `COMPLETED` bookings; 0 instructor mismatches vs. `bookings.instructor_id`.
- **Payments (`SUCCESS` only vs. `enrollments.agreed_price`):** 111 exact, 6 partial, 3 unpaid, 0 overpaid.
- **Unique identifiers:** `users.email` (135/135), `vehicles.registration_number` (18/18), `licences.licence_number` (90/90).

### Synthetic Data Caveats (Important for Testing & Analytics!)
1. **Qualification mismatch in CSV bookings:** **155 / 500** bookings assign an instructor whose `qualification` (`LMV` vs. `MCWG`) does not match the vehicle type. Backend `POST /api/bookings` **will** still enforce qualification checks on new bookings.
2. **Lesson count mismatch in CSV enrollments:** **109 / 120** enrollments have `completed_lessons` unequal to the count of `COMPLETED` bookings in `bookings.csv`. Backend `POST /api/lessons` will keep them synchronized for new lessons.
3. **`booking_actual_times` flags:** `instructor_attended = True` appears on 131 `SCHEDULED`, 37 `CANCELLED_LATE`, and 27 `CANCELLED_EARLY` bookings in the synthetic CSV. Analytics should filter by `bookings.status = 'COMPLETED'` when computing reliability metrics.
4. **Placeholder password hashes:** All 135 `users.csv` rows have `password_hash = 'REPLACE_WITH_REAL_HASH'`. Seed scripts must hash demo passwords with `bcryptjs`.
5. **Guardian data:** 24 learners have `guardian_name` / `guardian_phone`, while 55 learners have synthetic DOBs after `2008-12-31`.
6. **Note on `lesson_records.rating` vs `learner_feedback.rating`:** Both tables store a rating (`lesson_records.rating` ranges 2–5; `learner_feedback.rating` ranges 1–5).

---

## F. Missing Requirements for Backend Development

1. **Empty official SQL schema:** `schema.sql`, `constraints.sql`, `indexes.sql`, migrations, and `seed.sql` must be created in PostgreSQL (not yet present in GitHub).
2. **No `enrollment_id` on `bookings`:** Currently `bookings` links to `learner_id`, `instructor_id`, and `vehicle_id`, not `enrollment_id`. Acceptable for MVP while learners have one active enrollment, or add nullable `enrollment_id UUID REFERENCES enrollments(id)` as a minimal enhancement if agreed.
3. **No `created_at` / `updated_at` timestamps:** None of the 16 CSVs contain audit timestamps (optional enhancement in DDL with `DEFAULT CURRENT_TIMESTAMP`).
4. **No Python analytics API yet:** `analytics/app/` and FastAPI endpoints do not exist on GitHub. `services/analyticsService.js` will use PostgreSQL-backed queries for MVP and keep a clean, optional HTTP hook for the future Python service.
5. **No `password_hash` values:** Need agreed demo password(s) hashed with `bcryptjs` in our seed loader.
6. **Booking concurrency protection:** Need PostgreSQL transactional check (`BEGIN` / row locking or `EXCLUDE USING gist` with `btree_gist` extension) when creating/updating bookings.
7. **Configurable lesson-credit / cancellation policy:** `CANCELLED_EARLY` vs. `CANCELLED_LATE` exists in `bookings.status`; exact credit deduction rule should be kept configurable in backend config/service.

---

## G. Recommended Indexes for Important Queries

```sql
-- Auth & lookup
-- (users.email already gets a UNIQUE index)
CREATE INDEX idx_users_role ON users(role);

-- Profiles
-- (learners.user_id, instructors.user_id already UNIQUE)
CREATE INDEX idx_enquiries_status ON enquiries(status);
CREATE INDEX idx_enquiries_course_id ON enquiries(course_id);
CREATE INDEX idx_enrollments_learner_id ON enrollments(learner_id);
CREATE INDEX idx_enrollments_status ON enrollments(status);

-- Bookings (critical for conflict detection & dashboards)
CREATE INDEX idx_bookings_instructor_time ON bookings(instructor_id, start_at, end_at)
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE');
CREATE INDEX idx_bookings_learner_time ON bookings(learner_id, start_at, end_at)
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE');
CREATE INDEX idx_bookings_vehicle_time ON bookings(vehicle_id, start_at, end_at)
  WHERE status NOT IN ('CANCELLED_EARLY', 'CANCELLED_LATE');
CREATE INDEX idx_bookings_status_start ON bookings(status, start_at);

-- Lesson records, payments, licences, maintenance
CREATE INDEX idx_lesson_records_instructor_id ON lesson_records(instructor_id);
CREATE INDEX idx_payments_enrollment_status ON payments(enrollment_id, status);
CREATE INDEX idx_payments_learner_id ON payments(learner_id);
CREATE INDEX idx_payments_date ON payments(payment_date);
CREATE INDEX idx_licences_learner_id ON licences(learner_id);
CREATE INDEX idx_maintenance_vehicle_status ON maintenance(vehicle_id, status);

-- Analytics add-on
CREATE INDEX idx_attendance_instructor_date ON instructor_attendance(instructor_id, attendance_date);
CREATE INDEX idx_feedback_instructor_id ON learner_feedback(instructor_id);
CREATE INDEX idx_feedback_learner_id ON learner_feedback(learner_id);
```

*(Note: Partial indexes on `bookings` make conflict checks fast because cancelled bookings are automatically excluded from the index.)*

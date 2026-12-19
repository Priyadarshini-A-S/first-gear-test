# FirstGear analytics (FirstGear Intelligence)

This folder holds the instructor performance **scoring engine** used by the
FirstGear application, plus the original CSV data-cleaning pipeline and an
offline Streamlit prototype.

## How the app uses it (production path)

```
React (FirstGear Intelligence page)
   -> Express  GET /api/analytics/overview | /me | /instructors/:id | /export.csv
        (JWT + role checks; Admin = all instructors, Instructor = own data only,
         Staff/Learner = no access)
   -> services/analyticsService.js reads live rows from PostgreSQL
   -> spawns:  python -m analytics.app.cli   (JSON on stdin -> JSON on stdout)
   -> app/services/instructor_performance.py computes the metrics
```

* `app/cli.py` is a pure JSON bridge: it never opens the database or files and
  only accepts a whitelisted set of tables.
* The backend caches results for `ANALYTICS_CACHE_SECONDS` (default 60 s).
* Requirements for the app: Python 3.10+ and `pip install -r analytics/requirements.txt`
  (pandas, numpy). Set `ANALYTICS_PYTHON` in `Backend/.env` if `python`/`python3`
  is not on PATH (on Windows a venv path such as `..\.venv\Scripts\python.exe` works).
* Tests: `python -m pytest analytics/tests` (or `python -m unittest discover -s analytics/tests`)
  from the repository root.

### Scoring changes made during integration

* **Staff attendance removed.** Daily `instructor_attendance` is no longer read or
  scored. The former *attendance & reliability* component is now
  **session reliability**: lesson-level instructor attendance and on-time starts
  from `booking_actual_times`.
* **Licence success replaces the unavailable first-attempt metric.** It uses each
  learner's `licence_status` (APPROVED vs REJECTED) and attributes the learner to
  the instructor who delivered most of their completed lessons (falling back to
  the primary instructor). Attempt numbers are not recorded, so this is an
  approval rate, not a first-attempt pass rate. Minimum 5 decided learners.
* **Fairer completion.** Learner no-shows and lessons that have not started yet
  are excluded from the completion denominator.
* **Confidence and ranking.** `HIGH` (>=85% of weight evidenced), `MODERATE`
  (score exists, 50-85%), `LOW DATA CONFIDENCE` (no score). Only HIGH/MODERATE
  instructors are ranked; others are shown as *Unranked* instead of last.
* Weights: licence success 20%, feedback 20%, skill improvement 20%,
  lesson completion 15%, engagement 10%, session reliability 15%.

The sections below describe the original CSV pipeline and prototype.

# CSV data pipeline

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

## Offline Streamlit prototype (CSV snapshots)

This prototype predates the in-app **FirstGear Intelligence** page and reads CSV
snapshots, not the live database. It is kept for offline exploration; the
application itself never depends on these CSV files.

Install the standalone dashboard dependencies and start Streamlit from this
directory:

```powershell
python -m pip install -r requirements-dashboard.txt
streamlit run scripts/instructor_performance_dashboard.py
```

The app loads each valid `data/cleaned/<dataset>.csv` first and falls back to
`data/raw/<dataset>.csv` if the cleaned file is missing, malformed, or lacks its
required columns. Raw files are read-only. The scoring implementation and
configured weights are in `app/services/instructor_performance.py`; Streamlit
presentation and interactive charts are in `scripts/instructor_performance_dashboard.py`.
All instructor analytics sections and charts appear on one scrollable dashboard
page; the only selection control is the instructor picker for the individual
profile. KPI cards use three-column rows to keep labels readable.

### Observed data relationships and metric sources

- `instructors.id` joins to `users.id` through `instructors.user_id`; all 10
  instructor IDs have a matching display name. The current roster has 9 ACTIVE
  instructors and 1 ON_LEAVE instructor.
- `bookings.instructor_id` and `bookings.learner_id` directly identify the
  instructor and learner for booked sessions. Distinct non-cancelled booking
  learners define learner allocation; cancelled bookings are excluded.
- `lesson_records.booking_id` joins to `bookings.id`. `lesson_records.instructor_id`
  also matches the instructor roster. Lesson completion counts completed
  bookings; participation is completed bookings with at least one corresponding
  lesson record.
- `learner_feedback.instructor_id` directly links each rating to an instructor.
  Feedback scores use the observed 1–5 scale, normalized as
  `(mean_rating - 1) / 4 * 100`; records with missing or out-of-range ratings
  are not included.
- Skill change uses `lesson_records.skill_scores` in booking time order. It
  compares first and last observed scores for the same learner, skill, and
  instructor; only learners with repeat observations contribute. The score is
  `clip(50 + mean_change_points * 12.5, 0, 100)`, so no change maps to 50.
- Learner engagement averages available submetrics: share of instructor-booked
  learners with an ACTIVE enrollment, mean `completed_lessons / total_lessons`
  for enrolled learners booked with that instructor, and completed bookings
  with a lesson record divided by completed bookings. Enrollment has no
  instructor ID, so a learner linked to multiple instructors by bookings can
  contribute to each; this association is shown as a proxy, not sole ownership.
- Session reliability averages completed-session instructor attendance from
  `booking_actual_times.instructor_attended` and on-time starts (staff daily
  attendance is no longer used). On-time means
  actual start is at or before `bookings.start_at`. Actual-minus-booked duration
  is displayed as a descriptive mean, not scored because no tolerance is
  documented.
- Licence success uses `learners.licence_status` in the app (CSV mode falls back
  to `licences.test_result`: PASS = approved, FAIL = rejected) attributed to the
  learner's main instructor. `test_results.csv` (numeric IDs, no instructor) is
  only used for the prototype's school-wide first-attempt figure.
- `instructor_analytics_profile.csv` supplies employment profile context. Its
  salary is deliberately not used to make performance recommendations.
  `learners.csv` supports the learner ID relationship; it is not used to infer
  an instructor link.

### Score, confidence, and fairness

Weights are configurable in `DEFAULT_WEIGHTS` (currently 20/20/20/15/10/15 for
licence success, feedback, skill improvement, completion, engagement, session
reliability). Each available component is normalized to 0–100. The
composite is the weighted mean of observed components, divided by their
available weight; it is withheld when evidence covers less than 50% of total
weight. Weight coverage is displayed for each score. Missing dimensions are not
assigned zero and are not imputed.

Feedback needs at least 5 ratings, skill change at least 3 repeat-lesson
learners, lesson completion at least 10 eligible bookings, engagement at least
5 allocated learners, session reliability at least 10 sessions, and licence
success at least 5 decided learners before entering the score. Confidence is
`HIGH` at >=85% evidenced weight, `MODERATE` when a score exists below that, and
`LOW DATA CONFIDENCE` when the score is withheld. Only HIGH/MODERATE instructors
receive a rank; ties are sorted deterministically by name and ID, and
instructors without enough evidence stay visible as unranked.

Categories are configurable internal bands (90–100 Outstanding, 80–89
Excellent, 70–79 Good, 60–69 Needs Improvement, below 60 Requires Attention).
These are not validated employment standards. Recommendations show the metrics
and sample counts behind each insight; low learner allocation alone never
implies poor performance or a termination recommendation.

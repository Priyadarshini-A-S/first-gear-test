"""Evidence-based instructor performance metrics and CSV source loading."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Mapping

import numpy as np
import pandas as pd

LOGGER = logging.getLogger(__name__)

DATASETS = (
    "instructors",
    "users",
    "instructor_analytics_profile",
    "bookings",
    "booking_actual_times",
    "lesson_records",
    "learner_feedback",
    "learners",
    "enrollments",
    "licences",
    "test_results",
)
# Staff (daily) attendance was removed from FirstGear, so instructor_attendance is
# deliberately not loaded or scored. Reliability is measured per lesson instead.

# Kept as code-level configuration to make the proposed weighting auditable.
DEFAULT_WEIGHTS: dict[str, float] = {
    "licence_success": 0.20,
    "learner_feedback": 0.20,
    "skill_improvement": 0.20,
    "lesson_completion": 0.15,
    "learner_engagement": 0.10,
    "session_reliability": 0.15,
}
MINIMUM_SCORE_WEIGHT_COVERAGE = 0.50
MINIMUM_CONFIDENT_WEIGHT_COVERAGE = 0.85
MINIMUM_SAMPLE_SIZES: dict[str, int] = {
    "licence_success": 5,
    "learner_feedback": 5,
    "skill_improvement": 3,
    "lesson_completion": 10,
    "learner_engagement": 5,
    "session_reliability": 10,
}
PERFORMANCE_BANDS = (
    (90.0, "Outstanding"),
    (80.0, "Excellent"),
    (70.0, "Good"),
    (60.0, "Needs Improvement"),
    (0.0, "Requires Attention"),
)
HIGH_WORKLOAD_MULTIPLIER = 1.20

DATASET_METRIC_MAP: dict[str, list[str]] = {
    "instructors.csv": ["Instructor roster, employment status, instructor ID"],
    "users.csv": ["Instructor display name via instructors.user_id = users.id"],
    "instructor_analytics_profile.csv": [
        "Joined date, employment profile, optional workforce context"
    ],
    "bookings.csv": [
        "Assigned learners, booking completion rate, completed lessons, monthly lesson trend"
    ],
    "booking_actual_times.csv": [
        "Instructor session attendance and actual-versus-scheduled start time"
    ],
    "lesson_records.csv": [
        "Completed lesson records, skill improvement, lesson participation"
    ],
    "learner_feedback.csv": ["Average learner rating and feedback sample size"],
    "learners.csv": ["Validates learner identifiers; no instructor metric by itself"],
    "enrollments.csv": [
        "Active allocation and learner progression for learners booked with an instructor"
    ],
    "licences.csv": [
        "Legacy licence outcomes (CSV mode only): PASS/FAIL mapped to APPROVED/REJECTED"
    ],
    "test_results.csv": [
        "School-wide first-attempt test outcome; instructor attribution unavailable"
    ],
}

REQUIRED_COLUMNS: dict[str, set[str]] = {
    "instructors": {"id", "user_id"},
    "users": {"id"},
    "instructor_analytics_profile": {"instructor_id"},
    "bookings": {"id", "learner_id", "instructor_id", "status"},
    "booking_actual_times": {
        "booking_id",
        "instructor_attended",
    },
    "lesson_records": {"id", "booking_id", "instructor_id"},
    "learner_feedback": {"instructor_id", "rating"},
    "learners": {"id"},
    "enrollments": {"learner_id", "status"},
    "licences": set(),
    "test_results": {"attempt_number", "result", "test_type"},
}


def load_dashboard_data(data_root: Path) -> tuple[dict[str, pd.DataFrame], dict[str, str], list[str]]:
    """Load each available cleaned dataset, falling back to its raw CSV.

    CSV values are initially read as strings so identifiers retain leading
    zeroes and mixed numeric/string key domains are never coerced together.
    """
    root = Path(data_root)
    frames: dict[str, pd.DataFrame] = {}
    sources: dict[str, str] = {}
    warnings: list[str] = []
    for dataset in DATASETS:
        selected: tuple[Path, str] | None = None
        read_errors: list[str] = []
        for folder in ("cleaned", "raw"):
            path = root / folder / f"{dataset}.csv"
            if not path.is_file():
                continue
            try:
                frame = pd.read_csv(
                    path,
                    dtype="string",
                    keep_default_na=False,
                    encoding="utf-8-sig",
                    on_bad_lines="error",
                )
            except (OSError, UnicodeError, pd.errors.ParserError, pd.errors.EmptyDataError) as exc:
                read_errors.append(f"{folder}/{dataset}.csv: {exc}")
                continue
            missing = REQUIRED_COLUMNS[dataset] - set(frame.columns)
            if missing:
                read_errors.append(
                    f"{folder}/{dataset}.csv is missing columns: {', '.join(sorted(missing))}"
                )
                continue
            selected = (path, folder)
            frames[dataset] = frame
            sources[dataset] = folder
            break
        if selected is None:
            detail = "; ".join(read_errors) or "file not found in cleaned/ or raw/"
            warnings.append(f"{dataset}.csv unavailable: {detail}")
            LOGGER.warning("%s.csv unavailable: %s", dataset, detail)
    return frames, sources, warnings


def normalize_metric(value: Any, minimum: float, maximum: float) -> float | None:
    """Scale a finite value to [0, 100], preserving missing and zero-range data."""
    if value is None or pd.isna(value) or maximum <= minimum:
        return None
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return None
    if not np.isfinite(numeric):
        return None
    return float(np.clip((numeric - minimum) / (maximum - minimum) * 100.0, 0.0, 100.0))


def performance_category(score: Any) -> str:
    """Return the configurable internal category for a numeric score."""
    if score is None or pd.isna(score):
        return "Insufficient Evidence"
    for minimum, category in PERFORMANCE_BANDS:
        if float(score) >= minimum:
            return category
    return "Requires Attention"


def school_first_attempt_success(test_results: pd.DataFrame | None) -> dict[str, Any]:
    """Calculate school-wide first-attempt pass rate from explicit attempt fields."""
    empty = {
        "rate_pct": None,
        "passed": 0,
        "attempts": 0,
        "sample_confidence": "Unavailable",
        "scope": "school-wide; instructor attribution unavailable",
    }
    if test_results is None or not {"attempt_number", "result"} <= set(test_results.columns):
        return empty
    attempts = pd.to_numeric(test_results["attempt_number"], errors="coerce")
    results = test_results["result"].astype("string").str.strip().str.upper()
    valid = attempts.eq(1) & results.isin({"PASS", "PASSED", "FAIL", "FAILED"})
    sample = int(valid.sum())
    if sample == 0:
        return empty
    passed = int(results.loc[valid].isin({"PASS", "PASSED"}).sum())
    return {
        "rate_pct": passed / sample * 100.0,
        "passed": passed,
        "attempts": sample,
        "sample_confidence": "Low" if sample < 10 else "Moderate" if sample < 30 else "Higher",
        "scope": "school-wide; instructor attribution unavailable",
    }


def _column(frame: pd.DataFrame | None, name: str, default: Any = pd.NA) -> pd.Series:
    if frame is None or name not in frame.columns:
        return pd.Series(dtype="object")
    return frame[name]


def _normal_status(frame: pd.DataFrame, column: str = "status") -> pd.Series:
    if column not in frame.columns:
        return pd.Series("", index=frame.index, dtype="string")
    return frame[column].astype("string").str.strip().str.upper()


def _number_series(frame: pd.DataFrame, column: str) -> pd.Series:
    if column not in frame.columns:
        return pd.Series(np.nan, index=frame.index, dtype="float64")
    return pd.to_numeric(frame[column], errors="coerce")


def _licence_attribution(frames: Mapping[str, pd.DataFrame]) -> dict[str, str]:
    """Attribute each learner to the instructor who delivered most of their completed lessons.

    Falls back to learners.primary_instructor_id when the learner has no completed
    lessons. Ties are broken by instructor id so results are deterministic.
    """
    attribution: dict[str, str] = {}
    learners = frames.get("learners")
    if learners is not None and {"id", "primary_instructor_id"} <= set(learners.columns):
        for learner_id, instructor_id in zip(
            learners["id"].astype("string"), learners["primary_instructor_id"].astype("string")
        ):
            if pd.notna(instructor_id) and str(instructor_id).strip():
                attribution[str(learner_id)] = str(instructor_id)
    bookings = frames.get("bookings")
    if bookings is not None and {"learner_id", "instructor_id", "status"} <= set(bookings.columns):
        done = bookings[_normal_status(bookings).eq("COMPLETED")]
        if not done.empty:
            counts = (
                done.groupby(["learner_id", "instructor_id"]).size().rename("n").reset_index()
                .sort_values(["learner_id", "n", "instructor_id"], ascending=[True, False, True], kind="stable")
                .drop_duplicates("learner_id")
            )
            for learner_id, instructor_id in zip(counts["learner_id"], counts["instructor_id"]):
                attribution[str(learner_id)] = str(instructor_id)
    return attribution


def _licence_outcomes(frames: Mapping[str, pd.DataFrame]) -> dict[str, str]:
    """Return learner_id -> APPROVED/REJECTED for decided licence applications.

    Uses learners.licence_status (application data). In CSV mode, falls back to the
    legacy licences.csv test_result (PASS -> APPROVED, FAIL -> REJECTED).
    """
    outcomes: dict[str, str] = {}
    learners = frames.get("learners")
    if learners is not None and {"id", "licence_status"} <= set(learners.columns):
        status = _normal_status(learners, "licence_status")
        for learner_id, value in zip(learners["id"].astype("string"), status):
            if value in {"APPROVED", "REJECTED"}:
                outcomes[str(learner_id)] = str(value)
        return outcomes
    licences = frames.get("licences")
    if licences is not None and {"learner_id", "test_result"} <= set(licences.columns):
        result = _normal_status(licences, "test_result")
        for learner_id, value in zip(licences["learner_id"].astype("string"), result):
            if value == "PASS":
                outcomes[str(learner_id)] = "APPROVED"
            elif value == "FAIL":
                outcomes[str(learner_id)] = "REJECTED"
    return outcomes


def _skill_improvement(
    instructor_id: str,
    lessons: pd.DataFrame | None,
    bookings: pd.DataFrame | None,
) -> tuple[float | None, int, float | None]:
    """Measure first-to-last per-skill change for learners with repeated lessons."""
    if (
        lessons is None
        or bookings is None
        or not {"instructor_id", "booking_id", "skill_scores"} <= set(lessons.columns)
        or not {"id", "learner_id", "start_at"} <= set(bookings.columns)
    ):
        return None, 0, None
    instructor_lessons = lessons[
        lessons["instructor_id"].astype("string") == instructor_id
    ].copy()
    joined = instructor_lessons.merge(
        bookings[["id", "learner_id", "start_at"]],
        left_on="booking_id",
        right_on="id",
        how="inner",
        validate="many_to_one",
    )
    if joined.empty:
        return None, 0, None
    joined["_lesson_time"] = pd.to_datetime(joined["start_at"], format="mixed", errors="coerce")
    joined = joined.sort_values(["_lesson_time", "booking_id"], kind="stable")
    learner_deltas: list[float] = []
    for _, learner_lessons in joined.groupby("learner_id", dropna=True, sort=True):
        observed: dict[str, list[float]] = {}
        for value in learner_lessons["skill_scores"]:
            try:
                scores = json.loads(str(value))
            except (json.JSONDecodeError, TypeError, ValueError):
                continue
            if not isinstance(scores, dict):
                continue
            for skill, score in scores.items():
                if isinstance(score, bool) or not isinstance(score, (int, float)):
                    continue
                if np.isfinite(score) and 1 <= score <= 5:
                    observed.setdefault(str(skill), []).append(float(score))
        deltas = [values[-1] - values[0] for values in observed.values() if len(values) >= 2]
        if deltas:
            learner_deltas.append(float(np.mean(deltas)))
    if not learner_deltas:
        return None, 0, None
    average_change = float(np.mean(learner_deltas))
    # A 0-point change maps to 50, a full four-point improvement to 100.
    score = float(np.clip(50.0 + average_change * 12.5, 0.0, 100.0))
    return score, len(learner_deltas), average_change


def calculate_weighted_score(
    components: Mapping[str, float | None], weights: Mapping[str, float]
) -> tuple[float | None, float]:
    """Score observed components and return weight coverage as a percentage.

    The weighted mean is re-normalized over available components. It is withheld
    when less than half of configured weight has evidence, avoiding a misleading
    high score based on only one low-weight component.
    """
    if any(not np.isfinite(weight) or weight < 0 for weight in weights.values()):
        raise ValueError("Weights must be finite non-negative numbers")
    available: list[tuple[str, float]] = []
    for key, value in components.items():
        if key not in weights or weights[key] <= 0 or value is None:
            continue
        try:
            numeric_value = float(value)
        except (TypeError, ValueError):
            continue
        if np.isfinite(numeric_value):
            available.append((key, numeric_value))
    total_weight = sum(float(weight) for weight in weights.values() if weight > 0)
    available_weight = sum(float(weights[key]) for key, _ in available)
    coverage = available_weight / total_weight if total_weight > 0 else 0.0
    if coverage < MINIMUM_SCORE_WEIGHT_COVERAGE or available_weight <= 0:
        return None, coverage * 100.0
    score = sum(value * float(weights[key]) for key, value in available) / available_weight
    return float(np.clip(score, 0.0, 100.0)), coverage * 100.0


def _rating_aggregate(
    instructor_id: str, feedback: pd.DataFrame | None
) -> tuple[float | None, int, float | None]:
    if feedback is None or not {"instructor_id", "rating"} <= set(feedback.columns):
        return None, 0, None
    rows = feedback[feedback["instructor_id"].astype("string") == instructor_id]
    ratings = pd.to_numeric(rows["rating"], errors="coerce")
    ratings = ratings[ratings.between(1, 5)]
    if ratings.empty:
        return None, 0, None
    average = float(ratings.mean())
    return normalize_metric(average, 1, 5), len(ratings), average


def _build_instructor_metrics(
    instructor_row: pd.Series,
    frames: Mapping[str, pd.DataFrame],
    weights: Mapping[str, float],
    school_enrollments: pd.DataFrame,
    licence_attribution: Mapping[str, str] | None = None,
    licence_outcomes: Mapping[str, str] | None = None,
    as_of: pd.Timestamp | None = None,
) -> dict[str, Any]:
    instructor_id = str(instructor_row["instructor_id"])
    bookings = frames.get("bookings")
    if bookings is None or not {"id", "learner_id", "instructor_id", "status"} <= set(bookings.columns):
        instructor_bookings = pd.DataFrame(columns=["id", "learner_id", "status"])
    else:
        instructor_bookings = bookings[
            bookings["instructor_id"].astype("string") == instructor_id
        ].copy()
    booking_status = _normal_status(instructor_bookings)
    is_cancelled = booking_status.str.startswith("CANCELLED")
    active_bookings = instructor_bookings.loc[~is_cancelled].copy()
    active_status = _normal_status(active_bookings)
    completed_mask = active_status.eq("COMPLETED")
    # Completion rate: completed / lessons that were due. Learner no-shows and
    # lessons that have not started yet are not the instructor's responsibility.
    due_mask = active_status.isin({"COMPLETED", "SCHEDULED"})
    if as_of is not None and "start_at" in active_bookings.columns:
        starts = pd.to_datetime(active_bookings["start_at"], format="mixed", errors="coerce")
        due_mask &= completed_mask | starts.le(as_of).fillna(False)
    scheduled_or_completed_count = int(due_mask.sum())
    completed_count = int(completed_mask.sum())
    completion_pct = (
        completed_count / scheduled_or_completed_count * 100.0
        if scheduled_or_completed_count
        else None
    )
    allocated_learners = set(
        active_bookings["learner_id"].dropna().astype("string")
    ) - {""} if "learner_id" in active_bookings.columns else set()
    learner_count = len(allocated_learners)

    if "learner_id" in school_enrollments.columns:
        instructor_enrollments = school_enrollments[
            school_enrollments["learner_id"].astype("string").isin(allocated_learners)
        ]
    else:
        instructor_enrollments = pd.DataFrame()
    if not instructor_enrollments.empty and "status" in instructor_enrollments.columns:
        active_status = _normal_status(instructor_enrollments).eq("ACTIVE")
        active_learner_ids = set(
            instructor_enrollments.loc[active_status, "learner_id"]
            .dropna()
            .astype("string")
        )
    else:
        active_learner_ids = set()
    active_allocation_pct = (
        len(active_learner_ids) / learner_count * 100.0 if learner_count else None
    )

    if (
        not instructor_enrollments.empty
        and {"learner_id", "total_lessons", "completed_lessons"} <= set(instructor_enrollments.columns)
    ):
        total_lessons = _number_series(instructor_enrollments, "total_lessons")
        completed_lessons = _number_series(instructor_enrollments, "completed_lessons")
        valid = (
            total_lessons.gt(0)
            & completed_lessons.notna()
            & completed_lessons.ge(0)
            & completed_lessons.le(total_lessons)
        )
        progression_rows = instructor_enrollments.loc[valid, ["learner_id"]].copy()
        progression_rows["_ratio"] = (
            completed_lessons.loc[valid].to_numpy(dtype=float)
            / total_lessons.loc[valid].to_numpy(dtype=float)
        )
        progression_by_learner = progression_rows.groupby("learner_id")["_ratio"].mean()
        progression_pct = (
            float(progression_by_learner.mean() * 100.0)
            if not progression_by_learner.empty
            else None
        )
        progression_sample = len(progression_by_learner)
    else:
        progression_pct = None
        progression_sample = 0

    completed_booking_ids = set(
        active_bookings.loc[completed_mask, "id"].dropna().astype("string")
    ) if "id" in active_bookings.columns else set()
    lessons = frames.get("lesson_records")
    if lessons is not None and {"booking_id", "instructor_id"} <= set(lessons.columns):
        lesson_rows = lessons[
            (lessons["instructor_id"].astype("string") == instructor_id)
            & lessons["booking_id"].astype("string").isin(completed_booking_ids)
        ]
        completed_lesson_records = len(set(lesson_rows["booking_id"].dropna().astype("string")))
    else:
        completed_lesson_records = 0
    participation_pct = (
        completed_lesson_records / completed_count * 100.0 if completed_count else None
    )

    engagement_parts = [
        value
        for value in (active_allocation_pct, progression_pct, participation_pct)
        if value is not None
    ]
    engagement_pct = float(np.mean(engagement_parts)) if engagement_parts else None
    engagement_sample = min(
        learner_count,
        max(len(active_learner_ids), progression_sample, completed_lesson_records),
    ) if learner_count else 0

    actuals = frames.get("booking_actual_times")
    session_attendance_pct: float | None = None
    session_attendance_sample = 0
    punctuality_pct: float | None = None
    punctuality_sample = 0
    if actuals is not None and "booking_id" in actuals.columns and "id" in active_bookings.columns:
        completed_bookings = active_bookings.loc[completed_mask].copy()
        merged_actuals = completed_bookings.merge(
            actuals,
            left_on="id",
            right_on="booking_id",
            how="left",
            validate="one_to_one",
        )
        if "instructor_attended" in merged_actuals.columns:
            attended = merged_actuals["instructor_attended"].astype("string").str.strip().str.casefold()
            known = attended.isin({"true", "false", "1", "0"})
            session_attendance_sample = int(known.sum())
            if session_attendance_sample:
                session_attendance_pct = float(attended.loc[known].isin({"true", "1"}).mean() * 100.0)
        if {"start_at", "actual_start_at"} <= set(merged_actuals.columns):
            scheduled = pd.to_datetime(merged_actuals["start_at"], format="mixed", errors="coerce")
            actual_start = pd.to_datetime(
                merged_actuals["actual_start_at"], format="mixed", errors="coerce", utc=True
            ).dt.tz_localize(None)
            scheduled = pd.to_datetime(scheduled, errors="coerce", utc=True).dt.tz_localize(None)
            known = scheduled.notna() & actual_start.notna()
            punctuality_sample = int(known.sum())
            if punctuality_sample:
                punctuality_pct = float((actual_start.loc[known] <= scheduled.loc[known]).mean() * 100.0)
        duration_delta_sample = 0
        average_duration_delta_minutes: float | None = None
        if {
            "start_at",
            "end_at",
            "actual_duration_minutes",
        } <= set(merged_actuals.columns):
            scheduled_start = pd.to_datetime(
                merged_actuals["start_at"], format="mixed", errors="coerce"
            )
            scheduled_end = pd.to_datetime(
                merged_actuals["end_at"], format="mixed", errors="coerce"
            )
            scheduled_minutes = (scheduled_end - scheduled_start).dt.total_seconds() / 60.0
            actual_minutes = pd.to_numeric(
                merged_actuals["actual_duration_minutes"], errors="coerce"
            )
            duration_valid = scheduled_minutes.notna() & actual_minutes.notna()
            duration_delta_sample = int(duration_valid.sum())
            if duration_delta_sample:
                average_duration_delta_minutes = float(
                    (actual_minutes.loc[duration_valid] - scheduled_minutes.loc[duration_valid]).mean()
                )
    else:
        duration_delta_sample = 0
        average_duration_delta_minutes = None

    reliability_parts = [
        value for value in (session_attendance_pct, punctuality_pct) if value is not None
    ]
    session_reliability_pct = float(np.mean(reliability_parts)) if reliability_parts else None
    reliability_sample = max(session_attendance_sample, punctuality_sample)

    feedback_score, feedback_count, average_rating = _rating_aggregate(
        instructor_id, frames.get("learner_feedback")
    )
    skill_score, skill_learner_count, skill_change = _skill_improvement(
        instructor_id, frames.get("lesson_records"), bookings
    )
    # Licence success: share of decided applications (APPROVED vs REJECTED) among
    # learners attributed to this instructor. Attempt numbers are not recorded, so
    # this is an approval rate, not a first-attempt pass rate.
    attributed = [
        learner for learner, owner in (licence_attribution or {}).items() if owner == instructor_id
    ]
    decided = [(licence_outcomes or {}).get(learner) for learner in attributed]
    decided = [value for value in decided if value in {"APPROVED", "REJECTED"}]
    licence_sample = len(decided)
    licence_approved = sum(1 for value in decided if value == "APPROVED")
    licence_rate = licence_approved / licence_sample * 100.0 if licence_sample else None

    sample_counts = {
        "licence_success": licence_sample,
        "learner_feedback": feedback_count,
        "skill_improvement": skill_learner_count,
        "lesson_completion": scheduled_or_completed_count,
        "learner_engagement": learner_count,
        "session_reliability": reliability_sample,
    }
    components = {
        "licence_success": licence_rate if licence_sample >= MINIMUM_SAMPLE_SIZES["licence_success"] else None,
        "learner_feedback": feedback_score if feedback_count >= MINIMUM_SAMPLE_SIZES["learner_feedback"] else None,
        "skill_improvement": skill_score if skill_learner_count >= MINIMUM_SAMPLE_SIZES["skill_improvement"] else None,
        "lesson_completion": completion_pct if scheduled_or_completed_count >= MINIMUM_SAMPLE_SIZES["lesson_completion"] else None,
        "learner_engagement": engagement_pct if learner_count >= MINIMUM_SAMPLE_SIZES["learner_engagement"] else None,
        "session_reliability": (
            session_reliability_pct
            if reliability_sample >= MINIMUM_SAMPLE_SIZES["session_reliability"]
            else None
        ),
    }
    score, coverage_pct = calculate_weighted_score(components, weights)
    confidence_issues: list[str] = []
    for component, minimum in MINIMUM_SAMPLE_SIZES.items():
        if sample_counts[component] < minimum:
            confidence_issues.append(
                f"{component.replace('_', ' ')} sample {sample_counts[component]} below {minimum}"
            )
    if coverage_pct < MINIMUM_CONFIDENT_WEIGHT_COVERAGE * 100:
        confidence_issues.append(f"Only {coverage_pct:.0f}% of scoring weight has usable evidence")
    # HIGH: >=85% of the weight is backed by adequate samples. MODERATE: a score
    # exists (>=50% coverage) but some dimensions are missing. LOW: no score.
    if score is None:
        confidence = "LOW DATA CONFIDENCE"
    elif coverage_pct >= MINIMUM_CONFIDENT_WEIGHT_COVERAGE * 100:
        confidence = "HIGH"
    else:
        confidence = "MODERATE"

    return {
        "instructor_id": instructor_id,
        "user_id": str(instructor_row.get("user_id", "")),
        "instructor_name": instructor_row.get("instructor_name") or "Name unavailable",
        "employment_status": instructor_row.get("employment_status") or "Unknown",
        "instructor_status": instructor_row.get("instructor_status") or "Unknown",
        "assigned_learners": learner_count,
        "active_allocated_learners": len(active_learner_ids),
        "active_allocation_pct": active_allocation_pct,
        "completed_lessons": completed_count,
        "scheduled_or_completed_lessons": scheduled_or_completed_count,
        "lesson_completion_pct": completion_pct,
        "lessons_with_records": completed_lesson_records,
        "lesson_participation_pct": participation_pct,
        "average_learner_rating": average_rating,
        "feedback_count": feedback_count,
        "feedback_score": components["learner_feedback"],
        "licence_success_pct": licence_rate,
        "licence_approved": licence_approved,
        "licence_decided_sample": licence_sample,
        "skill_improvement_pct": components["skill_improvement"],
        "skill_improvement_change_points": (
            skill_change
            if skill_learner_count >= MINIMUM_SAMPLE_SIZES["skill_improvement"]
            else None
        ),
        "skill_improvement_learner_count": skill_learner_count,
        "learner_progression_pct": progression_pct,
        "progression_learner_count": progression_sample,
        "learner_engagement_pct": engagement_pct,
        "session_attendance_pct": session_attendance_pct,
        "session_attendance_sample": session_attendance_sample,
        "on_time_start_pct": punctuality_pct,
        "on_time_start_sample": punctuality_sample,
        "average_duration_delta_minutes": average_duration_delta_minutes,
        "duration_comparison_sample": duration_delta_sample,
        "session_reliability_pct": session_reliability_pct,
        "licence_success_score": components["licence_success"],
        "lesson_completion_score": components["lesson_completion"],
        "learner_engagement_score": components["learner_engagement"],
        "session_reliability_score": components["session_reliability"],
        "score_weight_coverage_pct": coverage_pct,
        "performance_score": score,
        "performance_category": performance_category(score),
        "data_confidence": confidence,
        "confidence_notes": "; ".join(confidence_issues),
        "sample_counts": sample_counts,
        "scoring_components": components,
    }


def calculate_instructor_metrics(
    frames: Mapping[str, pd.DataFrame],
    weights: Mapping[str, float] | None = None,
    as_of: Any = None,
) -> pd.DataFrame:
    """Build deterministic, one-row-per-rostered-instructor performance metrics."""
    active_weights = dict(DEFAULT_WEIGHTS if weights is None else weights)
    if set(active_weights) != set(DEFAULT_WEIGHTS):
        raise ValueError(f"Weights must contain exactly: {', '.join(DEFAULT_WEIGHTS)}")
    if any(not np.isfinite(value) or value < 0 for value in active_weights.values()):
        raise ValueError("Weights must be finite non-negative numbers")
    if sum(active_weights.values()) <= 0:
        raise ValueError("At least one scoring weight must be positive")

    instructors = frames.get("instructors")
    if instructors is None or not {"id", "user_id"} <= set(instructors.columns):
        raise ValueError("instructors.csv must include id and user_id columns")
    roster = instructors.copy()
    roster["instructor_id"] = roster["id"].astype("string").str.strip()
    if "status" in roster.columns:
        roster["instructor_status"] = roster["status"].astype("string").str.strip().str.upper()
    else:
        roster["instructor_status"] = "Unknown"

    users = frames.get("users")
    if users is not None and {"id", "name"} <= set(users.columns):
        user_rows = users[["id", "name"]].copy()
        user_rows = user_rows[~user_rows["id"].duplicated(keep=False)]
        user_names = user_rows.set_index("id")["name"].to_dict()
        roster["instructor_name"] = roster["user_id"].map(user_names)
    else:
        roster["instructor_name"] = pd.NA

    if "employment_status" not in roster.columns:
        roster["employment_status"] = roster["instructor_status"]
    profile = frames.get("instructor_analytics_profile")
    if profile is not None and {"instructor_id", "employment_status"} <= set(profile.columns):
        profile_rows = profile[["instructor_id", "employment_status"]].copy()
        profile_rows = profile_rows[~profile_rows["instructor_id"].duplicated(keep=False)]
        profile_status = profile_rows.set_index("instructor_id")["employment_status"].to_dict()
        roster["employment_status"] = roster["instructor_id"].map(profile_status).fillna(
            roster["instructor_status"]
        )
    if "instructor_status" not in roster.columns:
        roster["instructor_status"] = "Unknown"
    if "instructor_name" not in roster.columns:
        roster["instructor_name"] = pd.NA
    roster["instructor_name"] = roster["instructor_name"].fillna(
        "Name unavailable"
    )
    roster["employment_status"] = roster["employment_status"].fillna("Unknown")

    enrollments = frames.get("enrollments")
    if enrollments is None:
        enrollments = pd.DataFrame(columns=["learner_id", "status"])

    attribution = _licence_attribution(frames)
    outcomes = _licence_outcomes(frames)
    as_of_ts = pd.Timestamp(as_of) if as_of is not None else None
    if as_of_ts is not None and as_of_ts.tzinfo is not None:
        as_of_ts = as_of_ts.tz_localize(None)
    records = [
        _build_instructor_metrics(
            row, frames, active_weights, enrollments, attribution, outcomes, as_of_ts
        )
        for _, row in roster.iterrows()
    ]
    metrics = pd.DataFrame.from_records(records)
    if metrics.empty:
        return metrics
    metrics["_sort_score"] = pd.to_numeric(metrics["performance_score"], errors="coerce")
    metrics["_sort_name"] = metrics["instructor_name"].astype("string").str.casefold()
    metrics = metrics.sort_values(
        ["_sort_score", "_sort_name", "instructor_id"],
        ascending=[False, True, True],
        na_position="last",
        kind="stable",
    ).reset_index(drop=True)
    # Only instructors with a defensible score are ranked; others stay unranked
    # instead of being placed below colleagues on missing evidence.
    rankable = metrics["_sort_score"].notna() & metrics["data_confidence"].ne("LOW DATA CONFIDENCE")
    ranks = pd.Series(pd.NA, index=metrics.index, dtype="Int64")
    ranks.loc[rankable] = np.arange(1, int(rankable.sum()) + 1)
    metrics["rank"] = ranks
    metrics = metrics.drop(columns=["_sort_score", "_sort_name"])
    return metrics


def build_monthly_trend(
    instructor_id: str, frames: Mapping[str, pd.DataFrame]
) -> pd.DataFrame:
    """Return monthly completed lessons and learner feedback where dates exist."""
    bookings = frames.get("bookings")
    if bookings is None or not {"instructor_id", "status", "start_at"} <= set(bookings.columns):
        return pd.DataFrame(columns=["month", "completed_lessons", "average_rating"])
    rows = bookings[bookings["instructor_id"].astype("string") == instructor_id].copy()
    rows = rows.loc[_normal_status(rows).eq("COMPLETED")]
    rows["_month"] = pd.to_datetime(rows["start_at"], format="mixed", errors="coerce").dt.to_period("M").astype("string")
    completed = rows.dropna(subset=["_month"]).groupby("_month").size().rename("completed_lessons")

    feedback = frames.get("learner_feedback")
    if feedback is not None and {"instructor_id", "rating", "submitted_at"} <= set(feedback.columns):
        feedback_rows = feedback[feedback["instructor_id"].astype("string") == instructor_id].copy()
        feedback_rows["_month"] = pd.to_datetime(
            feedback_rows["submitted_at"], format="mixed", errors="coerce"
        ).dt.to_period("M").astype("string")
        feedback_rows["_rating"] = pd.to_numeric(feedback_rows["rating"], errors="coerce")
        ratings = feedback_rows.dropna(subset=["_month", "_rating"]).groupby("_month")["_rating"].mean().rename("average_rating")
    else:
        ratings = pd.Series(dtype="float64", name="average_rating")
    result = pd.concat([completed, ratings], axis=1).reset_index(names="month")
    result["completed_lessons"] = result["completed_lessons"].fillna(0).astype(int)
    return result.sort_values("month").reset_index(drop=True)


def build_recommendations(metrics: pd.DataFrame) -> pd.DataFrame:
    """Create explainable, evidence-anchored recommendations without employment actions."""
    columns = ["instructor_id", "instructor_name", "recommendation", "evidence", "data_confidence"]
    if metrics.empty:
        return pd.DataFrame(columns=columns)
    recommendations: list[dict[str, Any]] = []
    scored = metrics[pd.to_numeric(metrics["performance_score"], errors="coerce").notna()]
    score_mean = float(scored["performance_score"].mean()) if not scored.empty else None
    learner_mean = float(metrics["assigned_learners"].mean()) if len(metrics) else None
    feedback_values = pd.to_numeric(metrics["average_learner_rating"], errors="coerce")
    feedback_mean = float(feedback_values.mean()) if feedback_values.notna().any() else None

    for _, row in metrics.iterrows():
        name = str(row["instructor_name"])
        if row["data_confidence"] == "LOW DATA CONFIDENCE":
            reasons = str(row["confidence_notes"])
            recommendations.append(
                {
                    "instructor_id": row["instructor_id"],
                    "instructor_name": name,
                    "recommendation": "Treat the current ranking as provisional",
                    "evidence": reasons or "Some performance dimensions have insufficient evidence.",
                    "data_confidence": row["data_confidence"],
                }
            )
        if (
            score_mean is not None
            and learner_mean is not None
            and pd.notna(row["performance_score"])
            and row["performance_score"] >= score_mean
            and row["assigned_learners"] < learner_mean
            and row["assigned_learners"] >= MINIMUM_SAMPLE_SIZES["learner_engagement"]
        ):
            recommendations.append(
                {
                    "instructor_id": row["instructor_id"],
                    "instructor_name": name,
                    "recommendation": "Review capacity and learner allocation",
                    "evidence": (
                        f"Provisional score {row['performance_score']:.1f} is at/above the "
                        f"scored-instructor average {score_mean:.1f}; {row['assigned_learners']} "
                        f"assigned learners is below the school roster average {learner_mean:.1f}. "
                        "This is a capacity review, not a negative performance conclusion."
                    ),
                    "data_confidence": row["data_confidence"],
                }
            )
        if (
            learner_mean is not None
            and feedback_mean is not None
            and row["assigned_learners"] >= learner_mean * HIGH_WORKLOAD_MULTIPLIER
            and row["feedback_count"] >= MINIMUM_SAMPLE_SIZES["learner_feedback"]
            and pd.notna(row["average_learner_rating"])
            and row["average_learner_rating"] < feedback_mean
        ):
            recommendations.append(
                {
                    "instructor_id": row["instructor_id"],
                    "instructor_name": name,
                    "recommendation": "Review workload and learner feedback",
                    "evidence": (
                        f"{row['assigned_learners']} learners versus school average {learner_mean:.1f}; "
                        f"rating {row['average_learner_rating']:.2f}/5 across {row['feedback_count']} "
                        f"responses versus school average {feedback_mean:.2f}/5."
                    ),
                    "data_confidence": row["data_confidence"],
                }
            )
        coaching_reasons: list[str] = []
        if (
            pd.notna(row["average_learner_rating"])
            and row["feedback_count"] >= MINIMUM_SAMPLE_SIZES["learner_feedback"]
            and row["average_learner_rating"] < 3.5
        ):
            coaching_reasons.append(
                f"learner rating {row['average_learner_rating']:.2f}/5 "
                f"from {row['feedback_count']} responses"
            )
        if (
            pd.notna(row["skill_improvement_change_points"])
            and row["skill_improvement_learner_count"] >= MINIMUM_SAMPLE_SIZES["skill_improvement"]
            and row["skill_improvement_change_points"] < 0
        ):
            coaching_reasons.append(
                f"average first-to-last skill change "
                f"{row['skill_improvement_change_points']:+.2f} points across "
                f"{row['skill_improvement_learner_count']} repeat learners"
            )
        if coaching_reasons:
            recommendations.append(
                {
                    "instructor_id": row["instructor_id"],
                    "instructor_name": name,
                    "recommendation": "Consider targeted coaching and support",
                    "evidence": "; ".join(coaching_reasons),
                    "data_confidence": row["data_confidence"],
                }
            )
    return pd.DataFrame.from_records(recommendations, columns=columns)


def unrostered_instructor_references(frames: Mapping[str, pd.DataFrame]) -> dict[str, int]:
    """Count instructor references in supported tables that are outside the roster."""
    roster = frames.get("instructors")
    if roster is None or "id" not in roster.columns:
        return {}
    known = set(roster["id"].dropna().astype("string"))
    counts: dict[str, int] = {}
    for dataset, column in (
        ("bookings", "instructor_id"),
        ("lesson_records", "instructor_id"),
        ("learner_feedback", "instructor_id"),
    ):
        frame = frames.get(dataset)
        if frame is None or column not in frame.columns:
            continue
        values = frame[column].dropna().astype("string")
        counts[dataset] = int((~values.isin(known)).sum())
    return counts

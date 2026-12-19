"""Dataset domain and cross-dataset validation rules."""

from __future__ import annotations

import json
from collections import defaultdict
from typing import Any

import numpy as np
import pandas as pd

Relationship = tuple[str, str, str, str]

# Only mappings supported by matching identifier domains are enforced.
VERIFIED_RELATIONSHIPS: list[Relationship] = [
    ("booking_actual_times", "booking_id", "bookings", "id"),
    ("bookings", "learner_id", "learners", "id"),
    ("bookings", "instructor_id", "instructors", "id"),
    ("bookings", "vehicle_id", "vehicles", "id"),
    ("enquiries", "course_id", "courses", "id"),
    ("enrollments", "learner_id", "learners", "id"),
    ("enrollments", "course_id", "courses", "id"),
    ("instructor_analytics_profile", "instructor_id", "instructors", "id"),
    ("instructor_attendance", "instructor_id", "instructors", "id"),
    ("instructors", "user_id", "users", "id"),
    ("learner_feedback", "lesson_record_id", "lesson_records", "id"),
    ("learner_feedback", "booking_id", "bookings", "id"),
    ("learner_feedback", "learner_id", "learners", "id"),
    ("learner_feedback", "instructor_id", "instructors", "id"),
    ("learners", "user_id", "users", "id"),
    ("lesson_records", "booking_id", "bookings", "id"),
    ("lesson_records", "instructor_id", "instructors", "id"),
    ("licences", "learner_id", "learners", "id"),
    ("maintenance", "vehicle_id", "vehicles", "id"),
    ("payments", "learner_id", "learners", "id"),
    ("payments", "enrollment_id", "enrollments", "id"),
]
UNVERIFIED_RELATIONSHIPS: list[Relationship] = [
    ("documents", "learner_id", "learners", "id"),
    ("documents", "verified_by_user_id", "users", "id"),
    ("invoices", "enrollment_id", "enrollments", "id"),
    ("payroll", "instructor_id", "instructors", "id"),
    ("test_results", "learner_id", "learners", "id"),
    ("test_results", "licence_id", "licences", "id"),
    ("traffic_fines", "vehicle_id", "vehicles", "id"),
    ("traffic_fines", "instructor_id", "instructors", "id"),
    ("traffic_fines", "booking_id", "bookings", "id"),
    ("vehicle_expenses", "vehicle_id", "vehicles", "id"),
    ("users", "role", "roles", "role_name"),
]
OBSERVED_CATEGORIES: dict[str, dict[str, set[str]]] = {
    "bookings": {"status": {"CANCELLED_EARLY", "CANCELLED_LATE", "COMPLETED", "SCHEDULED"}},
    "invoices": {"invoice_status": {"PAID", "PARTIALLY_PAID", "UNPAID"}},
    "payments": {
        "method": {"CARD", "CASH", "UPI"},
        "status": {"FAILED", "SUCCESS"},
    },
    "payroll": {"payment_status": {"PAID", "PENDING"}},
    "traffic_fines": {"payment_status": {"PAID", "UNDER_REVIEW", "UNPAID"}},
}


def _add(reasons: dict[Any, list[str]], indexes: pd.Index, rule: str) -> None:
    for index in indexes:
        reasons.setdefault(index, []).append(rule)


def _present(frame: pd.DataFrame, column: str) -> pd.Series:
    return frame[column].notna()


def _below_zero(frame: pd.DataFrame, column: str) -> pd.Series:
    return frame[column].notna() & (frame[column] < 0)


def validate_domain(
    dataset: str, frame: pd.DataFrame, reasons: dict[Any, list[str]]
) -> None:
    """Append evidence-based row-level domain violations to ``reasons``."""
    for column, categories in OBSERVED_CATEGORIES.get(dataset, {}).items():
        if column in frame.columns:
            invalid = frame[column].notna() & ~frame[column].isin(categories)
            _add(reasons, frame.index[invalid], f"unknown_category:{column}")

    for column in {
        "courses": {"price", "total_lessons", "lesson_duration"},
        "enrollments": {"agreed_price", "total_lessons", "completed_lessons"},
        "instructor_analytics_profile": {"monthly_salary", "experience_years", "weekly_working_hours"},
        "invoices": {"school_fee", "government_fee", "taxable_amount", "gst_rate", "gst_amount", "total_amount"},
        "maintenance": {"cost"},
        "payments": {"amount"},
        "payroll": {"regular_hours", "overtime_hours", "hourly_rate", "overtime_rate", "bonus_amount", "deduction_amount", "gross_amount", "net_amount"},
        "traffic_fines": {"fine_amount"},
        "vehicle_expenses": {"amount"},
    }.get(dataset, set()):
        if column in frame.columns:
            _add(reasons, frame.index[_below_zero(frame, column)], f"negative_value:{column}")

    if dataset in {"learner_feedback", "lesson_records"} and "rating" in frame.columns:
        invalid = _present(frame, "rating") & ~frame["rating"].between(1, 5)
        _add(reasons, frame.index[invalid], "rating_out_of_range:1-5")

    if dataset == "lesson_records" and "skill_scores" in frame.columns:
        for index, value in frame["skill_scores"].items():
            if pd.isna(value):
                continue
            try:
                scores = json.loads(str(value))
                valid = isinstance(scores, dict) and bool(scores)
                valid = valid and all(
                    isinstance(score, (int, float))
                    and not isinstance(score, bool)
                    and np.isfinite(score)
                    and 1 <= score <= 5
                    for score in scores.values()
                )
            except (json.JSONDecodeError, TypeError, ValueError):
                valid = False
            if not valid:
                _add(reasons, pd.Index([index]), "invalid_skill_scores_json_or_range")

    if dataset == "enrollments" and {"completed_lessons", "total_lessons"} <= set(frame.columns):
        invalid = (
            frame["completed_lessons"].notna()
            & frame["total_lessons"].notna()
            & (frame["completed_lessons"] > frame["total_lessons"])
        )
        _add(reasons, frame.index[invalid], "completed_lessons_exceed_total")
        _add(
            reasons,
            frame.index[frame["total_lessons"].notna() & (frame["total_lessons"] <= 0)],
            "non_positive_total_lessons",
        )

    if dataset == "courses" and "lesson_duration" in frame.columns:
        _add(reasons, frame.index[frame["lesson_duration"].notna() & (frame["lesson_duration"] <= 0)], "non_positive_lesson_duration")
        _add(reasons, frame.index[frame["total_lessons"].notna() & (frame["total_lessons"] <= 0)], "non_positive_total_lessons")

    if dataset == "instructor_analytics_profile" and "weekly_working_hours" in frame.columns:
        hours = frame["weekly_working_hours"]
        _add(reasons, frame.index[hours.notna() & ((hours <= 0) | (hours > 168))], "weekly_working_hours_out_of_range")
        _add(reasons, frame.index[frame["experience_years"].notna() & (frame["experience_years"] < 0)], "negative_experience_years")

    if dataset in {"bookings", "booking_actual_times"}:
        start_col, end_col = (
            ("start_at", "end_at") if dataset == "bookings" else ("actual_start_at", "actual_end_at")
        )
        if {start_col, end_col} <= set(frame.columns):
            invalid = frame[start_col].notna() & frame[end_col].notna() & (frame[start_col] >= frame[end_col])
            _add(reasons, frame.index[invalid], "end_time_not_after_start_time")
        if dataset == "booking_actual_times" and {
            "actual_start_at",
            "actual_end_at",
            "actual_duration_minutes",
        } <= set(frame.columns):
            elapsed = (frame["actual_end_at"] - frame["actual_start_at"]).dt.total_seconds() / 60
            invalid = (
                elapsed.notna()
                & frame["actual_duration_minutes"].notna()
                & ((elapsed - frame["actual_duration_minutes"]).abs() > 0.5)
            )
            _add(reasons, frame.index[invalid], "actual_duration_mismatch")

    if dataset == "instructor_attendance" and {"check_in", "check_out"} <= set(frame.columns):
        start = pd.to_timedelta(frame["check_in"], errors="coerce")
        end = pd.to_timedelta(frame["check_out"], errors="coerce")
        invalid = start.notna() & end.notna() & (end <= start)
        _add(reasons, frame.index[invalid], "check_out_not_after_check_in")

    if dataset == "invoices":
        if {"total_amount", "taxable_amount", "government_fee", "gst_amount"} <= set(frame.columns):
            expected = frame["taxable_amount"] + frame["government_fee"] + frame["gst_amount"]
            invalid = frame["total_amount"].notna() & expected.notna() & ((frame["total_amount"] - expected).abs() > 0.01)
            _add(reasons, frame.index[invalid], "invoice_total_mismatch")
        if {"issue_date", "due_date"} <= set(frame.columns):
            invalid = frame["issue_date"].notna() & frame["due_date"].notna() & (frame["due_date"] < frame["issue_date"])
            _add(reasons, frame.index[invalid], "due_date_before_issue_date")

    if dataset == "payroll":
        required = {"regular_hours", "overtime_hours", "hourly_rate", "overtime_rate", "bonus_amount", "gross_amount", "net_amount", "deduction_amount"}
        if required <= set(frame.columns):
            expected_gross = (
                frame["regular_hours"] * frame["hourly_rate"]
                + frame["overtime_hours"] * frame["overtime_rate"]
                + frame["bonus_amount"]
            )
            bad_gross = frame["gross_amount"].notna() & expected_gross.notna() & ((frame["gross_amount"] - expected_gross).abs() > 0.01)
            _add(reasons, frame.index[bad_gross], "gross_amount_mismatch")
            expected_net = frame["gross_amount"] - frame["deduction_amount"]
            bad_net = frame["net_amount"].notna() & expected_net.notna() & ((frame["net_amount"] - expected_net).abs() > 0.01)
            _add(reasons, frame.index[bad_net], "net_amount_mismatch")
        if {"pay_period_start", "pay_period_end"} <= set(frame.columns):
            invalid = frame["pay_period_start"].notna() & frame["pay_period_end"].notna() & (frame["pay_period_end"] < frame["pay_period_start"])
            _add(reasons, frame.index[invalid], "pay_period_end_before_start")
        if {"payment_status", "paid_date"} <= set(frame.columns):
            paid_without_date = frame["payment_status"].eq("PAID") & frame["paid_date"].isna()
            _add(reasons, frame.index[paid_without_date], "paid_payroll_missing_paid_date")

    if dataset == "licences" and {"issue_date", "expiry_date"} <= set(frame.columns):
        invalid = (
            frame["issue_date"].notna()
            & frame["expiry_date"].notna()
            & (frame["expiry_date"] < frame["issue_date"])
        )
        _add(reasons, frame.index[invalid], "expiry_date_before_issue_date")

    if dataset == "test_results" and {"test_date", "next_test_date"} <= set(frame.columns):
        invalid = frame["test_date"].notna() & frame["next_test_date"].notna() & (frame["next_test_date"] < frame["test_date"])
        _add(reasons, frame.index[invalid], "next_test_date_before_test_date")

    if dataset == "traffic_fines" and {"payment_status", "paid_at"} <= set(frame.columns):
        paid_without_date = frame["payment_status"].eq("PAID") & frame["paid_at"].isna()
        _add(reasons, frame.index[paid_without_date], "paid_fine_missing_paid_at")
        invalid = (
            frame["violation_date"].notna()
            & frame["paid_at"].notna()
            & (frame["paid_at"] < frame["violation_date"])
        )
        _add(reasons, frame.index[invalid], "fine_paid_before_violation")


def find_booking_conflicts(bookings: pd.DataFrame) -> dict[Any, set[str]]:
    """Return all booking rows participating in an overlapping resource schedule."""
    conflicts: dict[Any, set[str]] = defaultdict(set)
    required = {"id", "start_at", "end_at"}
    if not required <= set(bookings.columns):
        return conflicts
    active = bookings.copy()
    if "status" in active.columns:
        active = active[~active["status"].astype("string").str.startswith("CANCELLED")]
    active = active[active["start_at"].notna() & active["end_at"].notna()]
    resources = [column for column in ("learner_id", "instructor_id", "vehicle_id") if column in active.columns]
    rows = list(active.iterrows())
    for offset, (index, row) in enumerate(rows):
        for other_index, other in rows[offset + 1 :]:
            overlaps = row["start_at"] < other["end_at"] and other["start_at"] < row["end_at"]
            shares_resource = any(
                pd.notna(row[column]) and row[column] == other[column] for column in resources
            )
            if overlaps and shares_resource:
                conflicts[index].add(str(other["id"]))
                conflicts[other_index].add(str(row["id"]))
    return conflicts


def validate_relationships(
    datasets: dict[str, pd.DataFrame],
) -> tuple[dict[str, pd.DataFrame], list[dict[str, Any]]]:
    """Reject known orphan rows and report known and unverified FK candidates."""
    cleaned = {name: frame.copy() for name, frame in datasets.items()}
    report: list[dict[str, Any]] = []
    for child_name, child_column, parent_name, parent_key in VERIFIED_RELATIONSHIPS:
        if child_name not in cleaned or parent_name not in cleaned:
            report.append(
                {
                    "child_dataset": child_name,
                    "child_column": child_column,
                    "parent_dataset": parent_name,
                    "parent_key": parent_key,
                    "status": "not_checked_missing_dataset",
                    "orphan_rows": None,
                }
            )
            continue
        child = cleaned[child_name]
        parent = cleaned[parent_name]
        if child_column not in child.columns or parent_key not in parent.columns:
            report.append(
                {
                    "child_dataset": child_name,
                    "child_column": child_column,
                    "parent_dataset": parent_name,
                    "parent_key": parent_key,
                    "status": "not_checked_missing_column",
                    "orphan_rows": None,
                }
            )
            continue
        values = child[child_column].astype("string")
        known = set(parent[parent_key].dropna().astype("string"))
        missing = values.isna()
        orphan = values.notna() & ~values.isin(known)
        invalid = missing | orphan
        orphan_count = int(orphan.sum())
        missing_count = int(missing.sum())
        if invalid.any():
            rejected = child.loc[invalid].copy()
            rejected["source_row_number"] = rejected.index + 2
            rejected["rejection_reason"] = rejected.index.map(
                lambda index: f"missing_foreign_key:{child_column}"
                if missing.loc[index]
                else f"orphan_foreign_key:{child_column}->{parent_name}.{parent_key}"
            )
            existing = cleaned.get(f"{child_name}__rejected", pd.DataFrame())
            cleaned[f"{child_name}__rejected"] = pd.concat([existing, rejected])
            cleaned[child_name] = child.loc[~invalid].copy()
        tested = int(values.notna().sum())
        report.append(
            {
                "child_dataset": child_name,
                "child_column": child_column,
                "parent_dataset": parent_name,
                "parent_key": parent_key,
                "status": "verified",
                "tested_non_missing_values": tested,
                "matched_values": int(tested - orphan_count),
                "match_pct": round((tested - orphan_count) / tested * 100, 2) if tested else None,
                "missing_values": missing_count,
                "orphan_rows": orphan_count,
            }
        )

    for child_name, child_column, parent_name, parent_key in UNVERIFIED_RELATIONSHIPS:
        if child_name not in datasets or parent_name not in datasets:
            continue
        child, parent = datasets[child_name], datasets[parent_name]
        if child_column not in child.columns or parent_key not in parent.columns:
            continue
        values = child[child_column].astype("string")
        nonmissing = values.dropna()
        known = set(parent[parent_key].dropna().astype("string"))
        matches = int(nonmissing.isin(known).sum())
        checked = len(nonmissing)
        report.append(
            {
                "child_dataset": child_name,
                "child_column": child_column,
                "parent_dataset": parent_name,
                "parent_key": parent_key,
                "status": "unverified_not_enforced",
                "tested_non_missing_values": checked,
                "matched_values": matches,
                "match_pct": round(matches / checked * 100, 2) if checked else None,
                "missing_values": int(values.isna().sum()),
                "orphan_rows": None,
            }
        )
    return cleaned, report

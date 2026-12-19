"""Schema-aware, non-destructive cleaning helpers."""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from typing import Any

import pandas as pd

from .validator import validate_domain

LOGGER = logging.getLogger(__name__)

NUMERIC_COLUMNS: dict[str, dict[str, str]] = {
    "booking_actual_times": {"actual_duration_minutes": "integer"},
    "courses": {"price": "number", "total_lessons": "integer", "lesson_duration": "integer"},
    "enrollments": {
        "total_lessons": "integer",
        "completed_lessons": "integer",
        "agreed_price": "number",
    },
    "instructor_analytics_profile": {
        "monthly_salary": "number",
        "experience_years": "number",
        "weekly_working_hours": "number",
    },
    "invoices": {
        "school_fee": "number",
        "government_fee": "number",
        "taxable_amount": "number",
        "gst_rate": "number",
        "gst_amount": "number",
        "total_amount": "number",
    },
    "learner_feedback": {"rating": "integer"},
    "lesson_records": {"rating": "integer"},
    "maintenance": {"cost": "number"},
    "payments": {"amount": "number"},
    "payroll": {
        "regular_hours": "number",
        "overtime_hours": "number",
        "hourly_rate": "number",
        "overtime_rate": "number",
        "bonus_amount": "number",
        "deduction_amount": "number",
        "gross_amount": "number",
        "net_amount": "number",
    },
    "traffic_fines": {"fine_amount": "number"},
    "vehicle_expenses": {"amount": "number"},
}
DATE_COLUMNS: dict[str, set[str]] = {
    "booking_actual_times": {"actual_start_at", "actual_end_at"},
    "bookings": {"start_at", "end_at"},
    "documents": {"uploaded_at", "expiry_date"},
    "enrollments": {"enrolled_at"},
    "instructor_analytics_profile": {"joined_date"},
    "instructor_attendance": {"attendance_date"},
    "invoices": {"issue_date", "due_date"},
    "learner_feedback": {"submitted_at"},
    "learners": {"dob"},
    "licences": {"issue_date", "expiry_date", "test_date"},
    "maintenance": {"service_date"},
    "payments": {"payment_date"},
    "payroll": {"pay_period_start", "pay_period_end", "paid_date"},
    "test_results": {"test_date", "next_test_date"},
    "traffic_fines": {"violation_date", "paid_at"},
    "vehicle_expenses": {"expense_date"},
    "vehicles": {"insurance_expiry"},
}
TIME_COLUMNS: dict[str, set[str]] = {"instructor_attendance": {"check_in", "check_out"}}
BOOLEAN_COLUMNS: dict[str, set[str]] = {
    "booking_actual_times": {"instructor_attended"},
    "roles": {"is_active"},
}
CATEGORICAL_COLUMNS: dict[str, set[str]] = {
    "bookings": {"status"},
    "courses": {"vehicle_type"},
    "documents": {"document_type", "verification_status"},
    "enquiries": {"source", "status"},
    "enrollments": {"status"},
    "instructor_analytics_profile": {"employment_status"},
    "instructor_attendance": {"status"},
    "instructors": {"gender", "qualification", "status"},
    "invoices": {"invoice_status"},
    "licences": {"test_result"},
    "maintenance": {"status"},
    "payments": {"method", "status"},
    "payroll": {"payment_status"},
    "roles": {"role_name"},
    "test_results": {"test_type", "result"},
    "traffic_fines": {"violation_type", "payment_status"},
    "users": {"role"},
    "vehicle_expenses": {"expense_type"},
    "vehicles": {"vehicle_type", "status"},
}
UUID_COLUMNS: dict[str, set[str]] = {
    "booking_actual_times": {"booking_id"},
    "bookings": {"id", "learner_id", "instructor_id", "vehicle_id"},
    "courses": {"id"},
    "enquiries": {"id", "course_id"},
    "enrollments": {"id", "learner_id", "course_id"},
    "instructor_analytics_profile": {"instructor_id"},
    "instructor_attendance": {"id", "instructor_id"},
    "instructors": {"id", "user_id"},
    "learner_feedback": {"id", "lesson_record_id", "booking_id", "learner_id", "instructor_id"},
    "learners": {"id", "user_id"},
    "lesson_records": {"id", "booking_id", "instructor_id"},
    "licences": {"id", "learner_id"},
    "maintenance": {"id", "vehicle_id"},
    "payments": {"id", "learner_id", "enrollment_id"},
    "users": {"id"},
    "vehicles": {"id"},
}
PRIMARY_KEYS = {
    "booking_actual_times": "booking_id",
    "bookings": "id",
    "courses": "id",
    "documents": "document_id",
    "enquiries": "id",
    "enrollments": "id",
    "instructor_analytics_profile": "instructor_id",
    "instructor_attendance": "id",
    "instructors": "id",
    "invoices": "invoice_id",
    "learner_feedback": "id",
    "learners": "id",
    "lesson_records": "id",
    "licences": "id",
    "maintenance": "id",
    "payments": "id",
    "payroll": "payroll_id",
    "roles": "role_id",
    "test_results": "test_result_id",
    "traffic_fines": "fine_id",
    "users": "id",
    "vehicle_expenses": "expense_id",
    "vehicles": "id",
}
SNAKE_CASE = re.compile(r"[^a-zA-Z0-9]+")
UUID_PATTERN = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$"
)


@dataclass
class CleaningResult:
    """Clean rows and record-level rejections from one source dataset."""

    cleaned: pd.DataFrame
    rejected: pd.DataFrame
    input_rows: int
    duplicate_rows: int
    issues: list[dict[str, Any]]


def normalize_column_name(value: str) -> str:
    """Convert a column label to lowercase snake_case."""
    value = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", str(value).strip())
    return SNAKE_CASE.sub("_", value).strip("_").lower()


def _record_reasons(
    reasons: dict[Any, list[str]], indexes: pd.Index, message: str
) -> None:
    for index in indexes:
        reasons.setdefault(index, []).append(message)


def clean_dataset(dataset: str, source: pd.DataFrame) -> CleaningResult:
    """Normalize, type-convert, and apply single-table validation rules."""
    frame = source.copy()
    frame.columns = [normalize_column_name(str(column)) for column in frame.columns]
    if len(set(frame.columns)) != len(frame.columns):
        raise ValueError(f"{dataset}: column normalization produced duplicate names")

    frame = frame.apply(
        lambda column: column.astype("string").str.strip().replace("", pd.NA)
    )
    reasons: dict[Any, list[str]] = {}
    duplicate_mask = frame.duplicated(keep="first")
    _record_reasons(reasons, frame.index[duplicate_mask], "duplicate_row")
    duplicate_count = int(duplicate_mask.sum())

    primary_key = PRIMARY_KEYS.get(dataset)
    if primary_key and primary_key in frame.columns:
        key = frame[primary_key]
        _record_reasons(reasons, frame.index[key.isna()], f"missing_primary_key:{primary_key}")
        duplicate_key = key.notna() & key.duplicated(keep="first")
        _record_reasons(reasons, frame.index[duplicate_key], f"duplicate_primary_key:{primary_key}")

    for column, kind in NUMERIC_COLUMNS.get(dataset, {}).items():
        if column not in frame.columns:
            continue
        original = frame[column]
        converted = pd.to_numeric(original, errors="coerce")
        invalid = original.notna() & converted.isna()
        _record_reasons(reasons, frame.index[invalid], f"invalid_number:{column}")
        if kind == "integer":
            fractional = converted.notna() & (converted % 1 != 0)
            _record_reasons(reasons, frame.index[fractional], f"non_integer:{column}")
            converted = converted.where(~fractional).astype("Int64")
        else:
            converted = converted.astype("Float64")
        frame[column] = converted

    for column in DATE_COLUMNS.get(dataset, set()):
        if column not in frame.columns:
            continue
        original = frame[column]
        converted = pd.to_datetime(original, format="mixed", errors="coerce")
        invalid = original.notna() & converted.isna()
        _record_reasons(reasons, frame.index[invalid], f"invalid_date:{column}")
        frame[column] = converted

    for column in TIME_COLUMNS.get(dataset, set()):
        if column not in frame.columns:
            continue
        original = frame[column]
        converted = pd.to_datetime(original, format="%H:%M:%S", errors="coerce")
        invalid = original.notna() & converted.isna()
        _record_reasons(reasons, frame.index[invalid], f"invalid_time:{column}")
        frame[column] = converted.dt.strftime("%H:%M:%S").astype("string")

    for column in BOOLEAN_COLUMNS.get(dataset, set()):
        if column not in frame.columns:
            continue
        original = frame[column]
        normalized = original.str.casefold()
        boolean_map = {"true": True, "false": False, "1": True, "0": False}
        converted = normalized.map(boolean_map).astype("boolean")
        invalid = original.notna() & converted.isna()
        _record_reasons(reasons, frame.index[invalid], f"invalid_boolean:{column}")
        frame[column] = converted

    for column in CATEGORICAL_COLUMNS.get(dataset, set()):
        if column in frame.columns:
            frame[column] = frame[column].str.upper()
    if "email" in frame.columns:
        frame["email"] = frame["email"].str.lower()

    for column in UUID_COLUMNS.get(dataset, set()):
        if column not in frame.columns:
            continue
        values = frame[column]
        invalid = values.notna() & ~values.str.match(UUID_PATTERN)
        _record_reasons(reasons, frame.index[invalid], f"invalid_uuid:{column}")
        frame[column] = values.str.lower()

    validate_domain(dataset, frame, reasons)
    rejected_indexes = set(reasons)
    rejected = frame.loc[frame.index.isin(rejected_indexes)].copy()
    if not rejected.empty:
        rejected["source_row_number"] = rejected.index + 2
        rejected["rejection_reason"] = rejected.index.map(
            lambda index: "|".join(dict.fromkeys(reasons[index]))
        )
    cleaned = frame.loc[~frame.index.isin(rejected_indexes)].copy()
    LOGGER.info(
        "%s: input=%d cleaned=%d rejected=%d",
        dataset,
        len(frame),
        len(cleaned),
        len(rejected),
    )
    return CleaningResult(
        cleaned=cleaned,
        rejected=rejected,
        input_rows=len(frame),
        duplicate_rows=duplicate_count,
        issues=[
            {"source_row_number": int(index) + 2, "reasons": list(dict.fromkeys(messages))}
            for index, messages in reasons.items()
        ],
    )

"""JSON bridge between the FirstGear backend and the scoring engine.

The Node.js backend queries PostgreSQL (enforcing role permissions there) and
pipes the rows to this module on stdin:

    {"frames": {"instructors": [...], "bookings": [...], ...},
     "asOf": "2026-12-20T09:00:00", "weights": {...optional}}

It prints a single JSON document with per-instructor metrics, monthly trends,
recommendations and school-level summaries. No database access or files are
used here, so analytics logic stays separate from the application and UI.

Run:  python -m analytics.app.cli < payload.json
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd

from analytics.app.services.instructor_performance import (
    DEFAULT_WEIGHTS,
    MINIMUM_SAMPLE_SIZES,
    MINIMUM_SCORE_WEIGHT_COVERAGE,
    PERFORMANCE_BANDS,
    build_monthly_trend,
    build_recommendations,
    calculate_instructor_metrics,
)

ALLOWED_FRAMES = {
    "instructors",
    "users",
    "instructor_analytics_profile",
    "bookings",
    "booking_actual_times",
    "lesson_records",
    "learner_feedback",
    "learners",
    "enrollments",
}
MAX_ROWS_PER_FRAME = 500_000


class PayloadError(ValueError):
    """Raised when the backend payload is malformed."""


def _clean(value: Any) -> Any:
    """Make pandas/numpy values JSON-safe (NaN/NA -> null)."""
    if isinstance(value, dict):
        return {str(k): _clean(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_clean(v) for v in value]
    if value is None or value is pd.NA or value is pd.NaT:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        number = float(value)
        return None if math.isnan(number) or math.isinf(number) else round(number, 4)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if isinstance(value, pd.Timestamp):
        return value.isoformat()
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    return value


def _frames_from_payload(payload: dict[str, Any]) -> dict[str, pd.DataFrame]:
    raw_frames = payload.get("frames")
    if not isinstance(raw_frames, dict):
        raise PayloadError("payload.frames must be an object of table name -> rows")
    unknown = set(raw_frames) - ALLOWED_FRAMES
    if unknown:
        raise PayloadError(f"Unsupported frames: {', '.join(sorted(unknown))}")
    frames: dict[str, pd.DataFrame] = {}
    for name, rows in raw_frames.items():
        if not isinstance(rows, list):
            raise PayloadError(f"frames.{name} must be a list of rows")
        if len(rows) > MAX_ROWS_PER_FRAME:
            raise PayloadError(f"frames.{name} exceeds {MAX_ROWS_PER_FRAME} rows")
        frame = pd.DataFrame.from_records(rows)
        for column in frame.columns:
            # The engine expects string-typed CSV-like values; JSON objects are re-encoded.
            frame[column] = frame[column].map(
                lambda v: json.dumps(v) if isinstance(v, (dict, list)) else (None if v is None else str(v))
            ).astype("string")
        frames[name] = frame
    if "instructors" not in frames:
        raise PayloadError("frames.instructors is required")
    return frames


def _school_summary(frames: dict[str, pd.DataFrame], as_of: pd.Timestamp) -> dict[str, Any]:
    bookings = frames.get("bookings", pd.DataFrame())
    status = bookings["status"].astype("string").str.upper() if "status" in bookings else pd.Series(dtype="string")
    starts = pd.to_datetime(bookings.get("start_at"), format="mixed", errors="coerce") if "start_at" in bookings else pd.Series(dtype="datetime64[ns]")
    due = status.eq("COMPLETED") | (status.eq("SCHEDULED") & starts.le(as_of).fillna(False))
    completed = int(status.eq("COMPLETED").sum())
    feedback = frames.get("learner_feedback", pd.DataFrame())
    ratings = pd.to_numeric(feedback.get("rating"), errors="coerce") if "rating" in feedback else pd.Series(dtype="float64")
    ratings = ratings[ratings.between(1, 5)]
    learners = frames.get("learners", pd.DataFrame())
    licence = learners["licence_status"].astype("string").str.upper().value_counts().to_dict() if "licence_status" in learners else {}
    decided = int(licence.get("APPROVED", 0)) + int(licence.get("REJECTED", 0))
    rating_distribution = {str(k): int(v) for k, v in ratings.astype(int).value_counts().sort_index().items()}
    return {
        "lessons": {
            "total": int(len(bookings)),
            "completed": completed,
            "scheduledUpcoming": int((status.eq("SCHEDULED") & starts.gt(as_of).fillna(False)).sum()),
            "cancelled": int(status.str.startswith("CANCELLED").fillna(False).sum()),
            "noShow": int(status.eq("NO_SHOW").sum()),
            "completionRatePct": (completed / int(due.sum()) * 100.0) if int(due.sum()) else None,
            "awaitingCompletionUpdate": int((status.eq("SCHEDULED") & starts.le(as_of).fillna(False)).sum()),
        },
        "feedback": {
            "count": int(len(ratings)),
            "averageRating": float(ratings.mean()) if len(ratings) else None,
            "distribution": rating_distribution,
        },
        "licence": {
            "notApplied": int(licence.get("NOT_APPLIED", 0)),
            "applied": int(licence.get("APPLIED", 0)),
            "approved": int(licence.get("APPROVED", 0)),
            "rejected": int(licence.get("REJECTED", 0)),
            "decided": decided,
            "approvalRatePct": (int(licence.get("APPROVED", 0)) / decided * 100.0) if decided else None,
        },
    }


def run(payload: dict[str, Any]) -> dict[str, Any]:
    frames = _frames_from_payload(payload)
    as_of = pd.Timestamp(payload.get("asOf") or datetime.now(timezone.utc).replace(tzinfo=None))
    if as_of.tzinfo is not None:
        as_of = as_of.tz_localize(None)
    weights = payload.get("weights") or None

    metrics = calculate_instructor_metrics(frames, weights, as_of=as_of)
    recommendations = build_recommendations(metrics)

    instructors = []
    trends: dict[str, list[dict[str, Any]]] = {}
    for record in metrics.to_dict(orient="records"):
        instructors.append(_clean(record))
        trend = build_monthly_trend(str(record["instructor_id"]), frames)
        trends[str(record["instructor_id"])] = _clean(trend.to_dict(orient="records"))

    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "asOf": as_of.isoformat(),
        "methodology": {
            "weights": weights or DEFAULT_WEIGHTS,
            "minimumSamples": MINIMUM_SAMPLE_SIZES,
            "minimumScoreCoveragePct": MINIMUM_SCORE_WEIGHT_COVERAGE * 100,
            "bands": [{"minimum": m, "label": label} for m, label in PERFORMANCE_BANDS],
        },
        "instructors": instructors,
        "trends": trends,
        "recommendations": _clean(recommendations.to_dict(orient="records")),
        "school": _clean(_school_summary(frames, as_of)),
    }


def main() -> int:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
        if not isinstance(payload, dict):
            raise PayloadError("payload must be a JSON object")
        result = run(payload)
    except (PayloadError, ValueError, json.JSONDecodeError) as exc:
        json.dump({"error": str(exc)}, sys.stdout)
        return 2
    json.dump(result, sys.stdout, default=str)
    return 0


if __name__ == "__main__":
    sys.exit(main())

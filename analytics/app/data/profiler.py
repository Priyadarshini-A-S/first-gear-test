"""Schema and data-quality profiling for source CSV datasets."""

from __future__ import annotations

import logging
import re
from pathlib import Path
from typing import Any

import pandas as pd

from .loader import DataLoadError, load_csv

LOGGER = logging.getLogger(__name__)
SENSITIVE_COLUMNS = {
    "address",
    "email",
    "feedback_comment",
    "file_url",
    "guardian_name",
    "guardian_phone",
    "name",
    "password_hash",
    "phone",
}


def _looks_like_date(series: pd.Series) -> bool:
    values = series.dropna().astype("string").str.strip()
    values = values[values.ne("")]
    return bool(len(values) and pd.to_datetime(values, format="mixed", errors="coerce").notna().mean() >= 0.8)


def profile_frame(dataset_name: str, frame: pd.DataFrame) -> dict[str, Any]:
    """Return column-level, key, and quality metadata without exposing sensitive values."""
    row_count = len(frame)
    columns: list[dict[str, Any]] = []
    candidates: list[str] = []
    for name in frame.columns:
        series = frame[name]
        nonblank = series.dropna().astype("string").str.strip()
        nonblank = nonblank[nonblank.ne("")]
        distinct = int(nonblank.nunique())
        unique_nonnull = bool(len(nonblank) and distinct == len(nonblank))
        if (name == "id" or name.endswith("_id")) and unique_nonnull and len(nonblank) == row_count:
            candidates.append(name)

        numeric = pd.to_numeric(nonblank, errors="coerce")
        numeric_candidate = bool(len(nonblank) and numeric.notna().mean() >= 0.8)
        date_candidate = _looks_like_date(nonblank)
        if date_candidate:
            inferred_type = "datetime"
        elif numeric_candidate:
            inferred_type = "integer" if bool((numeric.dropna() % 1 == 0).all()) else "number"
        elif nonblank.str.casefold().isin({"true", "false"}).all() and len(nonblank):
            inferred_type = "boolean"
        else:
            inferred_type = "string"
        values: list[str] | None = None
        if distinct <= 30 and name not in SENSITIVE_COLUMNS:
            values = sorted(nonblank.unique().tolist())

        columns.append(
            {
                "name": name,
                "source_dtype": str(series.dtype),
                "inferred_value_type": inferred_type,
                "missing_count": int(series.isna().sum() + series.astype("string").str.strip().eq("").sum()),
                "distinct_non_missing": distinct,
                "unique_non_missing": unique_nonnull,
                "numeric_candidate": numeric_candidate,
                "date_or_timestamp_candidate": date_candidate,
                "categorical_values": values,
                "categorical_values_redacted": name in SENSITIVE_COLUMNS and distinct > 0,
            }
        )

    return {
        "dataset": dataset_name,
        "row_count": row_count,
        "column_count": len(frame.columns),
        "duplicate_row_count": int(frame.duplicated().sum()),
        "candidate_primary_keys": candidates,
        "column_names": list(frame.columns),
        "columns": columns,
    }


def infer_candidate_foreign_keys(profiles: dict[str, pd.DataFrame]) -> list[dict[str, Any]]:
    """Infer named ID references and compare values to same-named parent keys."""
    findings: list[dict[str, Any]] = []
    for child_name, child in sorted(profiles.items()):
        for field in child.columns:
            if field == "id" or not field.endswith("_id"):
                continue
            parent_hint = re.sub(r"_id$", "", field)
            if parent_hint.startswith("verified_by_"):
                parent_hint = parent_hint.removeprefix("verified_by_")
            for parent_name, parent in sorted(profiles.items()):
                if child_name == parent_name:
                    continue
                if parent_name.rstrip("s") != parent_hint:
                    continue
                key = "id" if "id" in parent.columns else f"{parent_hint}_id"
                if key not in parent.columns:
                    continue
                left = set(child[field].astype("string").str.strip()) - {""}
                right = set(parent[key].astype("string").str.strip()) - {""}
                if not left:
                    continue
                matches = len(left & right)
                findings.append(
                    {
                        "child_dataset": child_name,
                        "child_column": field,
                        "candidate_parent_dataset": parent_name,
                        "parent_key": key,
                        "distinct_child_values": len(left),
                        "matched_distinct_values": matches,
                        "match_pct": round(matches / len(left) * 100, 2),
                    }
                )
    return findings


def profile_directory(directory: Path) -> dict[str, Any]:
    """Profile all valid CSVs in ``directory`` and note individual read failures."""
    profiles: dict[str, pd.DataFrame] = {}
    dataset_reports: dict[str, Any] = {}
    errors: list[dict[str, str]] = []
    for path in sorted(Path(directory).glob("*.csv")):
        try:
            frame = load_csv(path)
            profiles[path.stem] = frame
            dataset_reports[path.stem] = profile_frame(path.stem, frame)
        except DataLoadError as exc:
            errors.append({"file": path.name, "error": str(exc)})
    return {
        "datasets": dataset_reports,
        "candidate_foreign_keys": infer_candidate_foreign_keys(profiles),
        "load_errors": errors,
    }

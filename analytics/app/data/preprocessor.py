"""End-to-end orchestration for the GearUp 360 data quality pipeline."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd

from .cleaner import PRIMARY_KEYS, CleaningResult, clean_dataset
from .loader import DataLoadError, load_csv
from .profiler import profile_frame
from .validator import (
    VERIFIED_RELATIONSHIPS,
    find_booking_conflicts,
    validate_relationships,
)

LOGGER = logging.getLogger(__name__)
QUALITY_METHODOLOGY = {
    "completeness_pct": "Non-missing source cells divided by all source cells. Optional missing values affect completeness only.",
    "validity_pct": "Accepted rows divided by source rows after parsing, domain rules, enforced foreign keys, and conflict checks.",
    "uniqueness_pct": "Distinct, non-missing values in the configured candidate primary key divided by source rows.",
    "referential_integrity_pct": "Matched non-missing references divided by all rows evaluated for verified relationships; unverified candidates are excluded.",
}


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")


def _append_rejections(
    results: dict[str, CleaningResult],
    dataset: str,
    rejected: pd.DataFrame,
) -> None:
    if rejected.empty:
        return
    result = results[dataset]
    existing = result.rejected
    combined = pd.concat([existing, rejected])
    combined = combined[~combined.index.duplicated(keep="first")]
    result.rejected = combined


def _apply_booking_conflicts(
    datasets: dict[str, pd.DataFrame], results: dict[str, CleaningResult]
) -> None:
    if "bookings" not in datasets:
        return
    conflicts = find_booking_conflicts(datasets["bookings"])
    if not conflicts:
        return
    frame = datasets["bookings"]
    indexes = list(conflicts)
    rejected = frame.loc[indexes].copy()
    rejected["source_row_number"] = rejected.index + 2
    rejected["rejection_reason"] = rejected.index.map(
        lambda index: "resource_time_conflict:"
        + ",".join(sorted(conflicts[index]))
    )
    _append_rejections(results, "bookings", rejected)
    datasets["bookings"] = frame.drop(index=indexes)


def run_pipeline(raw_directory: Path, output_directory: Path) -> dict[str, Any]:
    """Clean every readable source file and write datasets and quality reports."""
    raw_directory = Path(raw_directory)
    output_directory = Path(output_directory)
    rejected_directory = output_directory / "rejected"
    reports_directory = output_directory / "reports"
    output_directory.mkdir(parents=True, exist_ok=True)
    rejected_directory.mkdir(parents=True, exist_ok=True)
    reports_directory.mkdir(parents=True, exist_ok=True)

    raw_frames: dict[str, pd.DataFrame] = {}
    profile: dict[str, Any] = {}
    load_errors: list[dict[str, str]] = []
    for path in sorted(raw_directory.glob("*.csv")):
        try:
            frame = load_csv(path)
            raw_frames[path.stem] = frame
            profile[path.stem] = profile_frame(path.stem, frame)
        except DataLoadError as exc:
            load_errors.append({"file": path.name, "error": str(exc)})

    results: dict[str, CleaningResult] = {}
    clean_frames: dict[str, pd.DataFrame] = {}
    for name, frame in raw_frames.items():
        try:
            result = clean_dataset(name, frame)
        except ValueError as exc:
            LOGGER.exception("Unable to clean %s", name)
            load_errors.append({"file": f"{name}.csv", "error": str(exc)})
            continue
        results[name] = result
        clean_frames[name] = result.cleaned

    relation_frames, foreign_key_rows = validate_relationships(clean_frames)
    for name in results:
        clean_frames[name] = relation_frames.get(name, clean_frames[name])
        _append_rejections(
            results, name, relation_frames.get(f"{name}__rejected", pd.DataFrame())
        )
    _apply_booking_conflicts(clean_frames, results)

    for name, result in results.items():
        cleaned = clean_frames[name]
        cleaned.to_csv(output_directory / f"{name}.csv", index=False, date_format="%Y-%m-%dT%H:%M:%S%z")
        if result.rejected.empty:
            pd.DataFrame(columns=[*result.cleaned.columns, "source_row_number", "rejection_reason"]).to_csv(
                rejected_directory / f"{name}.csv", index=False
            )
        else:
            result.rejected.to_csv(
                rejected_directory / f"{name}.csv",
                index=False,
                date_format="%Y-%m-%dT%H:%M:%S%z",
            )

    dataset_profile = {
        "datasets": profile,
        "relationships": {
            "verified": [
                {"child_dataset": child, "child_column": col, "parent_dataset": parent, "parent_key": key}
                for child, col, parent, key in VERIFIED_RELATIONSHIPS
            ],
            "inferred_candidates": foreign_key_rows,
        },
        "load_errors": load_errors,
    }
    _write_json(reports_directory / "dataset_profile.json", dataset_profile)

    missing_rows: list[dict[str, Any]] = []
    duplicate_rows: list[dict[str, Any]] = []
    quality_rows: list[dict[str, Any]] = []
    summaries: dict[str, Any] = {}
    domain_findings: list[dict[str, Any]] = []
    for name, result in results.items():
        raw = raw_frames[name]
        cleaned = clean_frames[name]
        for column in raw.columns:
            missing = raw[column].isna() | raw[column].astype("string").str.strip().eq("")
            missing_count = int(missing.sum())
            missing_rows.append(
                {
                    "dataset": name,
                    "column": column,
                    "missing_count": missing_count,
                    "missing_pct": round(missing_count / len(raw) * 100, 2) if len(raw) else 0.0,
                }
            )
        duplicate_rows.append(
            {
                "dataset": name,
                "duplicate_row_count": result.duplicate_rows,
                "candidate_primary_key": PRIMARY_KEYS.get(name),
            }
        )
        input_count = len(raw)
        key = PRIMARY_KEYS.get(name)
        if key and key in raw.columns and input_count:
            key_values = raw[key].astype("string").str.strip()
            unique_count = int(key_values[key_values.ne("")].nunique())
            uniqueness = unique_count / input_count * 100
        else:
            uniqueness = None

        dataset_fk = [
            row for row in foreign_key_rows
            if row["child_dataset"] == name and row["status"] == "verified"
        ]
        fk_total = sum(
            int(row.get("tested_non_missing_values", 0)) + int(row.get("missing_values", 0))
            for row in dataset_fk
        )
        fk_matches = sum(int(row.get("matched_values", 0)) for row in dataset_fk)
        referential_integrity = fk_matches / fk_total * 100 if fk_total else None
        completeness_denominator = input_count * len(raw.columns)
        missing_cells = sum(
            int((raw[column].isna() | raw[column].astype("string").str.strip().eq("")).sum())
            for column in raw.columns
        )
        completeness = (
            (completeness_denominator - missing_cells) / completeness_denominator * 100
            if completeness_denominator
            else None
        )
        validity = len(cleaned) / input_count * 100 if input_count else None
        quality_rows.append(
            {
                "dataset": name,
                "input_rows": input_count,
                "cleaned_rows": len(cleaned),
                "rejected_rows": len(result.rejected),
                "completeness_pct": round(completeness, 2) if completeness is not None else None,
                "validity_pct": round(validity, 2) if validity is not None else None,
                "uniqueness_pct": round(uniqueness, 2) if uniqueness is not None else None,
                "referential_integrity_pct": round(referential_integrity, 2) if referential_integrity is not None else None,
            }
        )
        summaries[name] = {
            "input_rows": input_count,
            "cleaned_rows": len(cleaned),
            "rejected_rows": len(result.rejected),
            "duplicate_rows": result.duplicate_rows,
        }
        domain_findings.extend(
            {"dataset": name, **issue} for issue in result.issues
        )

    pd.DataFrame(missing_rows).to_csv(reports_directory / "missing_values_report.csv", index=False)
    pd.DataFrame(duplicate_rows).to_csv(reports_directory / "duplicate_records_report.csv", index=False)
    pd.DataFrame(foreign_key_rows).to_csv(reports_directory / "foreign_key_report.csv", index=False)
    pd.DataFrame(quality_rows).to_csv(reports_directory / "data_quality_report.csv", index=False)

    summary = {
        "datasets": summaries,
        "load_errors": load_errors,
        "methodology": QUALITY_METHODOLOGY,
    }
    _write_json(reports_directory / "cleaning_summary.json", summary)
    _write_json(
        reports_directory / "validation_report.json",
        {
            "foreign_keys": foreign_key_rows,
            "domain_rejection_counts": _count_reasons(results),
            "unverified_relationships": [
                row for row in foreign_key_rows if row["status"] == "unverified_not_enforced"
            ],
            "notes": [
                "Unverified ID mappings are reported but not enforced or rejected.",
                "Optional missing fields affect completeness only and are not rejected solely for being missing.",
            ],
            "methodology": QUALITY_METHODOLOGY,
        },
    )
    return {
        "summary": summary,
        "quality": quality_rows,
        "foreign_keys": foreign_key_rows,
        "profile": dataset_profile,
    }


def _count_reasons(results: dict[str, CleaningResult]) -> dict[str, dict[str, int]]:
    counts: dict[str, dict[str, int]] = {}
    for name, result in results.items():
        dataset_counts: dict[str, int] = {}
        if not result.rejected.empty and "rejection_reason" in result.rejected.columns:
            for value in result.rejected["rejection_reason"].dropna():
                for reason in str(value).split("|"):
                    dataset_counts[reason] = dataset_counts.get(reason, 0) + 1
        counts[name] = dataset_counts
    return counts

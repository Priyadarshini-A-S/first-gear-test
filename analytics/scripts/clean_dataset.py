"""Run cleaning, validation, and report generation for all raw CSVs."""

from __future__ import annotations

import logging
from pathlib import Path
import sys

ANALYTICS_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ANALYTICS_DIR.parent))

from analytics.app.data.preprocessor import run_pipeline  # noqa: E402


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    result = run_pipeline(
        ANALYTICS_DIR / "data" / "raw",
        ANALYTICS_DIR / "data" / "cleaned",
    )
    summary = result["summary"]
    print("dataset,input_rows,cleaned_rows,rejected_rows")
    for name, counts in summary["datasets"].items():
        print(
            f"{name},{counts['input_rows']},{counts['cleaned_rows']},"
            f"{counts['rejected_rows']}"
        )
    print("\nData quality metrics")
    for quality in result["quality"]:
        print(
            "{dataset}: completeness={completeness_pct}% validity={validity_pct}% "
            "uniqueness={uniqueness_pct}% referential_integrity={referential_integrity_pct}%".format(
                **quality
            )
        )
    print(f"\nReports: {ANALYTICS_DIR / 'data' / 'cleaned' / 'reports'}")
    for error in summary["load_errors"]:
        print(f"ERROR {error['file']}: {error['error']}")
    return 1 if summary["load_errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())

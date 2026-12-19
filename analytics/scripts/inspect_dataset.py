"""Generate a detailed profile for every CSV in analytics/data/raw."""

from __future__ import annotations

import json
import logging
from pathlib import Path
import sys

ANALYTICS_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ANALYTICS_DIR.parent))

from analytics.app.data.profiler import profile_directory  # noqa: E402


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    raw_dir = ANALYTICS_DIR / "data" / "raw"
    report_dir = ANALYTICS_DIR / "data" / "cleaned" / "reports"
    report_dir.mkdir(parents=True, exist_ok=True)
    report = profile_directory(raw_dir)
    path = report_dir / "dataset_profile.json"
    path.write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    print(f"Profiled {len(report['datasets'])} dataset(s); report: {path}")
    print("dataset,row_count,column_count,duplicate_rows")
    for name, item in report["datasets"].items():
        print(
            f"{name},{item['row_count']},{item['column_count']},"
            f"{item['duplicate_row_count']}"
        )
    for error in report["load_errors"]:
        print(f"ERROR {error['file']}: {error['error']}")
    return 1 if report["load_errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())

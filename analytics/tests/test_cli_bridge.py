"""Tests for the JSON bridge used by the Node.js backend."""

import json
import subprocess
import sys
import unittest
from pathlib import Path

from analytics.app.cli import PayloadError, run

REPO_ROOT = Path(__file__).resolve().parents[2]


def payload() -> dict:
    bookings = [
        {"id": f"b-{i}", "learner_id": f"l-{i % 3}", "instructor_id": "inst-a",
         "start_at": "2026-01-05T09:00:00", "end_at": "2026-01-05T10:00:00", "status": "COMPLETED"}
        for i in range(4)
    ]
    return {
        "asOf": "2026-02-01T00:00:00",
        "frames": {
            "instructors": [{"id": "inst-a", "user_id": "u-a", "status": "ACTIVE"}],
            "users": [{"id": "u-a", "name": "Asha"}],
            "bookings": bookings,
            "lesson_records": [
                {"id": "r-0", "booking_id": "b-0", "instructor_id": "inst-a",
                 "skill_scores": {"steering": 2, "parking": 3}},
            ],
            "learner_feedback": [{"instructor_id": "inst-a", "rating": 4, "submitted_at": "2026-01-05T11:00:00"}],
            "learners": [{"id": "l-0", "licence_status": "APPROVED"}, {"id": "l-1", "licence_status": "APPLIED"}],
            "enrollments": [],
        },
    }


class CliBridgeTests(unittest.TestCase):
    def test_run_returns_json_safe_metrics_and_school_summary(self) -> None:
        result = run(payload())
        text = json.dumps(result)  # must not raise (no NaN / numpy types)
        self.assertNotIn("NaN", text)
        self.assertEqual(len(result["instructors"]), 1)
        inst = result["instructors"][0]
        self.assertEqual(inst["instructor_name"], "Asha")
        self.assertIsNone(inst["performance_score"])  # tiny sample -> no invented score
        self.assertIsNone(inst["rank"])
        self.assertEqual(result["school"]["lessons"]["completed"], 4)
        self.assertEqual(result["school"]["licence"]["approved"], 1)
        self.assertEqual(result["school"]["feedback"]["count"], 1)
        self.assertIn("inst-a", result["trends"])

    def test_rejects_unknown_tables(self) -> None:
        bad = payload()
        bad["frames"]["instructor_attendance"] = []
        with self.assertRaises(PayloadError):
            run(bad)

    def test_module_entrypoint_reads_stdin(self) -> None:
        proc = subprocess.run(
            [sys.executable, "-m", "analytics.app.cli"],
            input=json.dumps(payload()), capture_output=True, text=True, cwd=REPO_ROOT, timeout=60,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("instructors", json.loads(proc.stdout))


if __name__ == "__main__":
    unittest.main()

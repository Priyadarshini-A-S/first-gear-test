"""Focused tests for schema normalization and data validation."""

import unittest

import pandas as pd

from analytics.app.data.cleaner import clean_dataset, normalize_column_name
from analytics.app.data.validator import find_booking_conflicts, validate_relationships


class DataPipelineTests(unittest.TestCase):
    def test_normalize_column_name_handles_mixed_case_and_spaces(self) -> None:
        self.assertEqual(normalize_column_name(" Actual Start-At "), "actual_start_at")

    def test_clean_dataset_rejects_duplicate_and_invalid_numeric_rows(self) -> None:
        first_id = "00000000-0000-4000-8000-000000000001"
        second_id = "00000000-0000-4000-8000-000000000002"
        source = pd.DataFrame(
            {
                "id": [first_id, second_id, second_id],
                "price": ["12.5", "not-a-number", "not-a-number"],
            }
        )

        result = clean_dataset("courses", source)

        self.assertEqual(len(result.cleaned), 1)
        self.assertEqual(len(result.rejected), 2)
        self.assertIn("invalid_number:price", result.rejected.iloc[0]["rejection_reason"])
        self.assertIn("duplicate_row", result.rejected.iloc[1]["rejection_reason"])

    def test_relationship_validation_rejects_known_orphan_but_not_unverified_mapping(self) -> None:
        datasets = {
            "bookings": pd.DataFrame({"id": ["booking-1"], "learner_id": ["missing"]}),
            "learners": pd.DataFrame({"id": ["learner-1"]}),
            "documents": pd.DataFrame({"learner_id": ["101"]}),
            "users": pd.DataFrame({"id": ["user-1"]}),
            "courses": pd.DataFrame({"id": []}),
            "instructors": pd.DataFrame({"id": []}),
            "vehicles": pd.DataFrame({"id": []}),
            "enrollments": pd.DataFrame({"id": []}),
            "lesson_records": pd.DataFrame({"id": []}),
            "instructor_analytics_profile": pd.DataFrame({"instructor_id": []}),
            "instructor_attendance": pd.DataFrame({"instructor_id": []}),
            "learner_feedback": pd.DataFrame({"id": []}),
            "licences": pd.DataFrame({"id": []}),
            "maintenance": pd.DataFrame({"id": []}),
            "payments": pd.DataFrame({"id": []}),
            "roles": pd.DataFrame({"role_name": []}),
        }

        cleaned, report = validate_relationships(datasets)

        self.assertEqual(len(cleaned["bookings"]), 0)
        self.assertEqual(len(cleaned["bookings__rejected"]), 1)
        self.assertEqual(len(cleaned["documents"]), 1)
        document_finding = next(
            row for row in report
            if row["child_dataset"] == "documents" and row["child_column"] == "learner_id"
        )
        self.assertEqual(document_finding["status"], "unverified_not_enforced")

    def test_booking_conflicts_mark_both_overlapping_resource_rows(self) -> None:
        bookings = pd.DataFrame(
            {
                "id": ["one", "two", "three"],
                "learner_id": ["learner", "other", "other"],
                "instructor_id": ["instructor", "instructor", "third"],
                "vehicle_id": ["vehicle", "other-vehicle", "third-vehicle"],
                "start_at": pd.to_datetime(
                    ["2026-01-01 09:00", "2026-01-01 09:30", "2026-01-01 10:15"]
                ),
                "end_at": pd.to_datetime(
                    ["2026-01-01 10:00", "2026-01-01 10:30", "2026-01-01 10:45"]
                ),
                "status": ["SCHEDULED", "SCHEDULED", "CANCELLED_EARLY"],
            }
        )

        conflicts = find_booking_conflicts(bookings)

        self.assertEqual(set(conflicts), {0, 1})

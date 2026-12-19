"""Tests for instructor analytics scoring, fairness, and missing evidence."""

import unittest

import numpy as np
import pandas as pd

from analytics.app.services.instructor_performance import (
    DEFAULT_WEIGHTS,
    calculate_instructor_metrics,
    calculate_weighted_score,
    normalize_metric,
    performance_category,
    school_first_attempt_success,
)


def minimal_frames() -> dict[str, pd.DataFrame]:
    """Create a small, explicitly linked test fixture without fabricated outcomes."""
    return {
        "instructors": pd.DataFrame(
            {
                "id": ["inst-b", "inst-a", "inst-c"],
                "user_id": ["user-b", "user-a", "user-c"],
                "status": ["ACTIVE", "ACTIVE", "ON_LEAVE"],
            }
        ),
        "users": pd.DataFrame(
            {
                "id": ["user-a", "user-b", "user-c"],
                "name": ["Alex", "Blair", "Casey"],
            }
        ),
        "instructor_analytics_profile": pd.DataFrame(
            {
                "instructor_id": ["inst-a", "inst-b", "inst-c"],
                "employment_status": ["ACTIVE", "ACTIVE", "ON_LEAVE"],
            }
        ),
        "bookings": pd.DataFrame(
            columns=["id", "learner_id", "instructor_id", "start_at", "end_at", "status"]
        ),
        "booking_actual_times": pd.DataFrame(
            columns=["booking_id", "actual_start_at", "instructor_attended"]
        ),
        "lesson_records": pd.DataFrame(
            columns=["id", "booking_id", "instructor_id", "skill_scores"]
        ),
        "learner_feedback": pd.DataFrame(columns=["instructor_id", "rating"]),
        "learners": pd.DataFrame(columns=["id"]),
        "enrollments": pd.DataFrame(
            columns=["learner_id", "status", "total_lessons", "completed_lessons"]
        ),
        "licences": pd.DataFrame(columns=["id", "learner_id", "test_result"]),
        "test_results": pd.DataFrame(
            columns=["attempt_number", "result", "test_type"]
        ),
    }


class InstructorPerformanceTests(unittest.TestCase):
    def test_metric_normalization_clamps_and_handles_missing_or_zero_range(self) -> None:
        self.assertEqual(normalize_metric(3, 1, 5), 50)
        self.assertEqual(normalize_metric(-1, 0, 100), 0)
        self.assertEqual(normalize_metric(101, 0, 100), 100)
        self.assertIsNone(normalize_metric(np.nan, 0, 100))
        self.assertIsNone(normalize_metric(1, 1, 1))

    def test_performance_bands_are_explicit_and_missing_stays_unavailable(self) -> None:
        self.assertEqual(performance_category(90), "Outstanding")
        self.assertEqual(performance_category(80), "Excellent")
        self.assertEqual(performance_category(70), "Good")
        self.assertEqual(performance_category(60), "Needs Improvement")
        self.assertEqual(performance_category(59.99), "Requires Attention")
        self.assertEqual(performance_category(None), "Insufficient Evidence")

    def test_roster_keeps_zero_activity_instructor_and_is_deterministic(self) -> None:
        frames = minimal_frames()
        first = calculate_instructor_metrics(frames)
        second = calculate_instructor_metrics(frames)

        self.assertEqual(len(first), 3)
        self.assertEqual(first["instructor_id"].tolist(), second["instructor_id"].tolist())
        self.assertEqual(
            first.set_index("instructor_id").loc["inst-a", "user_id"],
            "user-a",
        )
        # Nobody has a defensible score, so nobody is ranked.
        self.assertTrue(first["rank"].isna().all())
        self.assertEqual(set(first["instructor_id"]), {"inst-a", "inst-b", "inst-c"})
        self.assertTrue(first["performance_score"].isna().all())
        self.assertTrue(first["data_confidence"].eq("LOW DATA CONFIDENCE").all())
        self.assertEqual(first.loc[first["instructor_id"].eq("inst-c"), "assigned_learners"].iloc[0], 0)
        self.assertTrue(first["lesson_completion_pct"].isna().all())
        self.assertTrue(first["active_allocation_pct"].isna().all())
        self.assertTrue(first["session_reliability_pct"].isna().all())
        self.assertNotIn("attendance_pct", first.columns)

    def test_small_feedback_sample_is_visible_but_not_scored(self) -> None:
        frames = minimal_frames()
        frames["learner_feedback"] = pd.DataFrame(
            {"instructor_id": ["inst-a"] * 2, "rating": ["5", "5"]}
        )
        frames["bookings"] = pd.DataFrame(
            {
                "id": [f"booking-{index}" for index in range(10)],
                "learner_id": [f"learner-{index}" for index in range(10)],
                "instructor_id": ["inst-a"] * 10,
                "start_at": ["2026-01-01"] * 10,
                "end_at": ["2026-01-01"] * 10,
                "status": ["COMPLETED"] * 10,
            }
        )
        metrics = calculate_instructor_metrics(frames)
        row = metrics.loc[metrics["instructor_id"].eq("inst-a")].iloc[0]

        self.assertEqual(row["feedback_count"], 2)
        self.assertEqual(row["average_learner_rating"], 5)
        self.assertTrue(pd.isna(row["scoring_components"]["learner_feedback"]))
        self.assertTrue(pd.isna(row["feedback_score"]))
        self.assertEqual(row["completed_lessons"], 10)

    def test_completed_session_reliability_is_usable_without_daily_attendance_rows(self) -> None:
        frames = minimal_frames()
        booking_ids = [f"booking-{index}" for index in range(10)]
        frames["bookings"] = pd.DataFrame(
            {
                "id": booking_ids,
                "learner_id": [f"learner-{index}" for index in range(10)],
                "instructor_id": ["inst-a"] * 10,
                "start_at": ["2026-01-01T09:00:00"] * 10,
                "end_at": ["2026-01-01T10:00:00"] * 10,
                "status": ["COMPLETED"] * 10,
            }
        )
        frames["booking_actual_times"] = pd.DataFrame(
            {
                "booking_id": booking_ids,
                "actual_start_at": ["2026-01-01T09:00:00"] * 10,
                "instructor_attended": ["True"] * 10,
            }
        )

        metrics = calculate_instructor_metrics(frames)
        row = metrics.loc[metrics["instructor_id"].eq("inst-a")].iloc[0]

        self.assertEqual(row["session_reliability_pct"], 100)
        self.assertEqual(row["scoring_components"]["session_reliability"], 100)

    def test_school_first_attempt_rate_uses_only_explicit_attempt_one_outcomes(self) -> None:
        tests = pd.DataFrame(
            {
                "attempt_number": ["1", "1", "2", "1"],
                "result": ["PASSED", "FAILED", "PASSED", "PENDING"],
            }
        )

        result = school_first_attempt_success(tests)

        self.assertEqual(result["passed"], 1)
        self.assertEqual(result["attempts"], 2)
        self.assertEqual(result["rate_pct"], 50)
        self.assertEqual(result["sample_confidence"], "Low")

    def test_weights_are_validated(self) -> None:
        with self.assertRaises(ValueError):
            calculate_instructor_metrics(minimal_frames(), {"bad": 1})
        with self.assertRaises(ValueError):
            calculate_instructor_metrics(
                minimal_frames(), {key: 0 for key in DEFAULT_WEIGHTS}
            )

    def test_weighted_score_uses_only_available_metrics_and_reports_coverage(self) -> None:
        score, coverage = calculate_weighted_score(
            {
                "licence_success": None,
                "learner_feedback": 80,
                "skill_improvement": 60,
                "lesson_completion": 100,
                "learner_engagement": None,
                "session_reliability": 90,
            },
            DEFAULT_WEIGHTS,
        )

        self.assertAlmostEqual(coverage, 0.70 * 100)
        self.assertAlmostEqual(
            score,
            (80 * 0.20 + 60 * 0.20 + 100 * 0.15 + 90 * 0.15) / 0.70,
        )

    def test_weighted_score_is_withheld_below_minimum_evidence_coverage(self) -> None:
        score, coverage = calculate_weighted_score(
            {
                "licence_success": None,
                "learner_feedback": None,
                "skill_improvement": None,
                "lesson_completion": None,
                "learner_engagement": None,
                "session_reliability": 100,
            },
            DEFAULT_WEIGHTS,
        )

        self.assertIsNone(score)
        self.assertAlmostEqual(coverage, 15)

    def test_weighted_score_treats_pandas_missing_as_unavailable(self) -> None:
        score, coverage = calculate_weighted_score(
            {
                "licence_success": pd.NA,
                "learner_feedback": 100,
                "skill_improvement": 0,
                "lesson_completion": 50,
                "learner_engagement": pd.NA,
                "session_reliability": pd.NA,
            },
            DEFAULT_WEIGHTS,
        )

        self.assertAlmostEqual(score, 50)
        self.assertAlmostEqual(coverage, 55)

    def test_licence_success_is_attributed_to_main_instructor_with_minimum_sample(self) -> None:
        frames = minimal_frames()
        learners = [f"learner-{index}" for index in range(6)]
        frames["bookings"] = pd.DataFrame(
            {
                "id": [f"b-{index}" for index in range(7)],
                "learner_id": learners + ["learner-0"],
                "instructor_id": ["inst-a"] * 6 + ["inst-b"],
                "start_at": ["2026-01-01T09:00:00"] * 7,
                "end_at": ["2026-01-01T10:00:00"] * 7,
                "status": ["COMPLETED"] * 7,
            }
        )
        frames["learners"] = pd.DataFrame(
            {
                "id": learners,
                "licence_status": ["APPROVED", "APPROVED", "APPROVED", "REJECTED", "APPROVED", "APPLIED"],
            }
        )
        row = calculate_instructor_metrics(frames).set_index("instructor_id").loc["inst-a"]
        # learner-5 is still APPLIED (undecided) so only 5 decided outcomes count.
        self.assertEqual(row["licence_decided_sample"], 5)
        self.assertEqual(row["licence_approved"], 4)
        self.assertAlmostEqual(row["licence_success_pct"], 80)
        self.assertAlmostEqual(row["scoring_components"]["licence_success"], 80)
        other = calculate_instructor_metrics(frames).set_index("instructor_id").loc["inst-b"]
        self.assertEqual(other["licence_decided_sample"], 0)

    def test_no_shows_and_future_lessons_do_not_lower_completion(self) -> None:
        frames = minimal_frames()
        statuses = ["COMPLETED"] * 8 + ["SCHEDULED", "SCHEDULED", "NO_SHOW", "SCHEDULED"]
        starts = ["2026-01-01T09:00:00"] * 8 + ["2026-01-02T09:00:00", "2026-01-03T09:00:00", "2026-01-01T11:00:00", "2026-03-01T09:00:00"]
        frames["bookings"] = pd.DataFrame(
            {
                "id": [f"b-{index}" for index in range(12)],
                "learner_id": [f"l-{index}" for index in range(12)],
                "instructor_id": ["inst-a"] * 12,
                "start_at": starts,
                "end_at": starts,
                "status": statuses,
            }
        )
        metrics = calculate_instructor_metrics(frames, as_of="2026-02-01T00:00:00")
        row = metrics.set_index("instructor_id").loc["inst-a"]
        # Due: 8 completed + 2 past scheduled = 10. The no-show and the March lesson are excluded.
        self.assertEqual(row["scheduled_or_completed_lessons"], 10)
        self.assertAlmostEqual(row["lesson_completion_pct"], 80)

    def test_only_confidently_scored_instructors_are_ranked(self) -> None:
        frames = minimal_frames()
        ids = [f"b-{index}" for index in range(12)]
        frames["bookings"] = pd.DataFrame(
            {
                "id": ids,
                "learner_id": [f"l-{index % 6}" for index in range(12)],
                "instructor_id": ["inst-a"] * 12,
                "start_at": ["2026-01-01T09:00:00"] * 12,
                "end_at": ["2026-01-01T10:00:00"] * 12,
                "status": ["COMPLETED"] * 12,
            }
        )
        frames["booking_actual_times"] = pd.DataFrame(
            {"booking_id": ids, "actual_start_at": ["2026-01-01T09:00:00"] * 12, "instructor_attended": ["true"] * 12}
        )
        frames["learner_feedback"] = pd.DataFrame({"instructor_id": ["inst-a"] * 6, "rating": ["5"] * 6})
        frames["enrollments"] = pd.DataFrame(
            {
                "learner_id": [f"l-{index}" for index in range(6)],
                "status": ["ACTIVE"] * 6,
                "total_lessons": ["10"] * 6,
                "completed_lessons": ["2"] * 6,
            }
        )
        metrics = calculate_instructor_metrics(frames).set_index("instructor_id")
        self.assertEqual(metrics.loc["inst-a", "rank"], 1)
        self.assertIn(metrics.loc["inst-a", "data_confidence"], {"MODERATE", "HIGH"})
        self.assertTrue(pd.isna(metrics.loc["inst-b", "rank"]))
        self.assertTrue(pd.isna(metrics.loc["inst-c", "rank"]))


if __name__ == "__main__":
    unittest.main()

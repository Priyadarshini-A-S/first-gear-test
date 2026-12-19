"""Standalone Streamlit dashboard for instructor performance analytics."""

from __future__ import annotations

import json
import logging
from pathlib import Path
import sys
from typing import Any

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ANALYTICS_DIR = PROJECT_ROOT / "analytics"
sys.path.insert(0, str(PROJECT_ROOT))

from analytics.app.services.instructor_performance import (  # noqa: E402
    DATASET_METRIC_MAP,
    DEFAULT_WEIGHTS,
    PERFORMANCE_BANDS,
    calculate_instructor_metrics,
    build_monthly_trend,
    build_recommendations,
    load_dashboard_data,
    school_first_attempt_success,
    unrostered_instructor_references,
)

LOGGER = logging.getLogger(__name__)
COMPONENT_COLUMNS = {
    "Licence success": "licence_success_score",
    "Learner feedback": "feedback_score",
    "Skill improvement": "skill_improvement_pct",
    "Lesson completion": "lesson_completion_score",
    "Learner engagement": "learner_engagement_score",
    "Session reliability": "session_reliability_score",
}


@st.cache_data(show_spinner="Loading instructor CSV datasets...")
def load_analytics() -> tuple[dict[str, pd.DataFrame], dict[str, str], list[str], pd.DataFrame]:
    """Cache source loading and deterministic instructor metrics."""
    frames, sources, warnings = load_dashboard_data(ANALYTICS_DIR / "data")
    metrics = calculate_instructor_metrics(frames)
    return frames, sources, warnings, metrics


def _percent(value: Any, digits: int = 1) -> str:
    if value is None or pd.isna(value):
        return "Unavailable"
    return f"{float(value):.{digits}f}%"


def _number(value: Any, digits: int = 1) -> str:
    if value is None or pd.isna(value):
        return "Unavailable"
    return f"{float(value):,.{digits}f}"


def _rating(value: Any, count: int | None = None) -> str:
    if value is None or pd.isna(value):
        return "Unavailable"
    sample = f" (n={count})" if count is not None else ""
    return f"{float(value):.2f}/5{sample}"


def _name_for_id(metrics: pd.DataFrame, instructor_id: str) -> str:
    match = metrics.loc[metrics["instructor_id"].astype("string").eq(instructor_id)]
    return str(match.iloc[0]["instructor_name"]) if not match.empty else instructor_id


def _frame_csv(frame: pd.DataFrame) -> bytes:
    """Serialize metrics to CSV with structured evidence columns preserved as JSON."""
    export = frame.copy()
    for column in export.columns:
        if export[column].map(lambda value: isinstance(value, (dict, list))).any():
            export[column] = export[column].map(
                lambda value: json.dumps(value, sort_keys=True) if isinstance(value, (dict, list)) else value
            )
    return export.to_csv(index=False).encode("utf-8-sig")


def _style() -> None:
    st.markdown(
        """
        <style>
        :root { color-scheme: light; }
        .stApp { background: #f1f4f8; color: #172b45; }
        [data-testid="stHeader"] { background: rgba(241,244,248,.96); }
        [data-testid="stSidebar"] { background: #e8edf3; border-right: 1px solid #d5dde7; }
        [data-testid="stSidebar"] * { color: #263a53; }
        [data-testid="stMain"] { color: #172b45; }
        .hero { border-radius: 14px; padding: 1.35rem 1.65rem; margin: .2rem 0 1.15rem;
                color: #ffffff; background: #17364b; border-left: 6px solid #13836f; }
        .hero-kicker { color: #a4e5d7; font-weight: 700; font-size: .78rem;
                       letter-spacing: .15em; text-transform: uppercase; }
        .hero h1 { color: #ffffff; margin: .2rem 0; font-size: 2rem; line-height: 1.2; }
        .hero p { color: #e0e9f1; margin: .25rem 0 0; line-height: 1.45; }
        div[data-testid="stMetric"] { min-height: 116px; height: auto; background: #ffffff;
            padding: 1rem 1.1rem; border: 1px solid #d7e0e9; border-top: 3px solid #13836f;
            border-radius: 10px; box-shadow: 0 2px 8px #18334c0d; overflow: visible; }
        label[data-testid="stMetricLabel"] { color: #465a70 !important; white-space: normal; overflow: visible;
            min-height: 2.5rem; line-height: 1.25; font-size: .9rem; }
        label[data-testid="stMetricLabel"] p { color: #465a70 !important; white-space: normal; overflow-wrap: anywhere; }
        div[data-testid="stMetricValue"] { color: #142b43; line-height: 1.25;
            white-space: normal; overflow-wrap: anywhere; font-size: clamp(1.25rem, 1.8vw, 1.8rem); }
        div[data-testid="stMetricDelta"] { white-space: normal; overflow-wrap: anywhere; }
        h2, h3, h4 { color: #17364b !important; }
        hr { border-color: #d5dde7; }
        .stCaption, [data-testid="stCaptionContainer"] { color: #52657a; }
        [data-testid="stDataFrame"] { border: 1px solid #d7e0e9; border-radius: 8px; }
        [data-testid="stAlert"] { border-radius: 8px; }
        @media (max-width: 900px) {
            div[data-testid="stMetric"] { min-height: 104px; padding: .8rem; }
            .hero h1 { font-size: 1.65rem; }
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def _header() -> None:
    st.markdown(
        """
        <div class="hero">
          <div class="hero-kicker">FirstGear Driving School · Pune</div>
          <h1>FIRSTGEAR INTELLIGENCE</h1>
          <p>Employee Performance Analytics · Instructor outcomes, evidence, and workload</p>
        </div>
        """,
        unsafe_allow_html=True,
    )


def _school_test_outcomes(frames: dict[str, pd.DataFrame]) -> dict[str, Any]:
    return school_first_attempt_success(frames.get("test_results"))


def _overall_satisfaction(frames: dict[str, pd.DataFrame]) -> tuple[float | None, int]:
    feedback = frames.get("learner_feedback")
    if feedback is None or "rating" not in feedback.columns:
        return None, 0
    ratings = pd.to_numeric(feedback["rating"], errors="coerce")
    ratings = ratings[ratings.between(1, 5)]
    if ratings.empty:
        return None, 0
    return float(ratings.mean()), len(ratings)


def _leaderboard_table(metrics: pd.DataFrame) -> pd.DataFrame:
    columns = [
        "rank",
        "instructor_name",
        "instructor_id",
        "assigned_learners",
        "completed_lessons",
        "average_learner_rating",
        "feedback_count",
        "licence_success_pct",
        "licence_decided_sample",
        "skill_improvement_pct",
        "skill_improvement_learner_count",
        "session_reliability_pct",
        "performance_score",
        "score_weight_coverage_pct",
        "performance_category",
        "data_confidence",
    ]
    visible = metrics.loc[:, [column for column in columns if column in metrics.columns]].copy()
    return visible.rename(
        columns={
            "rank": "Rank",
            "instructor_name": "Instructor",
            "instructor_id": "Instructor ID",
            "assigned_learners": "Learners",
            "completed_lessons": "Completed lessons",
            "average_learner_rating": "Average rating / 5",
            "feedback_count": "Feedback n",
            "licence_success_pct": "Licence approval %",
            "licence_decided_sample": "Licence decided n",
            "skill_improvement_pct": "Skill improvement / 100",
            "skill_improvement_learner_count": "Skill sample learners",
            "session_reliability_pct": "Session reliability %",
            "performance_score": "Final score / 100",
            "score_weight_coverage_pct": "Scoring weight covered %",
            "performance_category": "Performance category",
            "data_confidence": "Evidence confidence",
        }
    )


def _overview(
    frames: dict[str, pd.DataFrame],
    metrics: pd.DataFrame,
) -> None:
    instructors = frames.get("instructors", pd.DataFrame())
    active_count = (
        int(instructors["status"].astype("string").str.upper().eq("ACTIVE").sum())
        if "status" in instructors.columns
        else None
    )
    scores = pd.to_numeric(metrics["performance_score"], errors="coerce")
    score_mean = float(scores.mean()) if scores.notna().any() else None
    scored = metrics.loc[scores.notna()]
    leader = scored.iloc[0] if not scored.empty else None
    satisfaction, feedback_count = _overall_satisfaction(frames)
    school_pass = _school_test_outcomes(frames)

    st.subheader("Executive Overview")
    kpis = st.columns(3)
    kpis[0].metric("Total instructors", f"{len(metrics):,}")
    kpis[1].metric("Active instructors", f"{active_count:,}" if active_count is not None else "Unavailable")
    kpis[2].metric("Average provisional score", _number(score_mean), "Scored instructors only")
    kpis = st.columns(3)
    kpis[0].metric(
        "Highest provisional score",
        str(leader["instructor_name"]) if leader is not None else "Unavailable",
        f"{leader['performance_score']:.1f} / 100" if leader is not None else None,
    )
    kpis[1].metric("Average learner satisfaction", _rating(satisfaction), f"{feedback_count} feedback responses")
    pass_value = (
        f"{school_pass['rate_pct']:.1f}%"
        if school_pass["rate_pct"] is not None
        else "Unavailable"
    )
    kpis[2].metric(
        "School first-attempt test success",
        pass_value,
        f"{school_pass['passed']} passed of {school_pass['attempts']} first attempts"
        if school_pass["rate_pct"] is not None
        else None,
    )
    st.caption(
        "The first-attempt rate is school-wide only. The test-results file has no "
        "instructor key and its learner IDs do not match the UUID learner roster."
    )
    if leader is not None:
        st.success(
            f"Current provisional leader: **{leader['instructor_name']}** — "
            f"{leader['performance_score']:.1f}/100 using "
            f"{leader['score_weight_coverage_pct']:.0f}% of scoring weight. "
            "Review the evidence confidence before comparing instructors."
        )
def _leaderboard(metrics: pd.DataFrame) -> None:
    st.subheader("Instructor Performance Leaderboard")
    st.caption(
        "All rostered instructors remain visible, including those without enough "
        "evidence to receive a score. Sort the table by selecting a column header."
    )
    scored = metrics[pd.to_numeric(metrics["performance_score"], errors="coerce").notna()]
    if not scored.empty:
        leader = scored.iloc[0]
        st.success(
            f"Top provisional performer: **{leader['instructor_name']}** — "
            f"{leader['performance_score']:.1f}/100 from "
            f"{leader['score_weight_coverage_pct']:.0f}% of scoring weight. "
            "All current instructor rankings have low data confidence."
        )
    visible = _leaderboard_table(metrics)
    st.dataframe(
        visible,
        width="stretch",
        hide_index=True,
        height=min(720, 42 + 38 * max(len(visible), 1)),
        column_config={
            "Rank": st.column_config.NumberColumn(format="%d"),
            "Final score / 100": st.column_config.ProgressColumn(
                min_value=0, max_value=100, format="%.1f"
            ),
            "Attendance %": st.column_config.NumberColumn(format="%.1f%%"),
            "First-attempt pass rate": st.column_config.NumberColumn(format="%.1f%%"),
            "Skill improvement / 100": st.column_config.NumberColumn(format="%.1f"),
            "Average rating / 5": st.column_config.NumberColumn(format="%.2f"),
        },
    )
    st.download_button(
        "Download instructor rankings CSV",
        _frame_csv(visible),
        file_name="instructor_rankings.csv",
        mime="text/csv",
    )
    st.markdown("#### Scoring engine")
    st.write(
        "The configured weights below total 100%. Instructor-level first-attempt "
        "success is unavailable in this data, so it is not assigned a zero or "
        "inferred from another instructor. Scores are the weighted mean of observed "
        "components, re-normalized over observed weights, and are withheld when "
        "less than 50% of total weight is supported. Weight coverage is shown beside every score."
    )
    weight_cols = st.columns(3)
    for index, (component, weight) in enumerate(DEFAULT_WEIGHTS.items()):
        weight_cols[index % 3].metric(component.replace("_", " ").title(), f"{weight:.0%}")
    st.caption(
        "Normalized components: feedback = (mean rating − 1) / 4 × 100; "
        "lesson completion = completed / (completed + scheduled) × 100; "
        "engagement = mean of active allocation %, learner progress %, and "
        "recorded lesson participation % when available; session reliability "
        "= mean of completed-session attendance % and on-time start % when "
        "available (staff daily attendance is no longer used). Skill improvement maps mean first-to-last "
        "skill-point change to 50 + change × 12.5 (1–5 skills; unchanged = 50)."
    )
    st.caption(
        "On-time means actual start is at or before booked start. Engagement links "
        "enrollments to an instructor through that learner’s bookings; a learner "
        "booked with multiple instructors contributes to each instructor."
    )
    st.caption(
        "Internal configurable scoring bands only — not validated employment standards: "
        + "90–100: Outstanding · 80–89: Excellent · 70–79: Good · "
        "60–69: Needs Improvement · below 60: Requires Attention"
        + " (configurable in PERFORMANCE_BANDS)"
    )
    st.markdown("#### Download full instructor metrics")
    st.download_button(
        "Download full metrics CSV",
        _frame_csv(metrics),
        file_name="instructor_full_metrics.csv",
        mime="text/csv",
    )


def _profile_charts(
    selected: pd.Series,
    frames: dict[str, pd.DataFrame],
    metrics: pd.DataFrame,
) -> None:
    instructor_id = str(selected["instructor_id"])
    trend = build_monthly_trend(instructor_id, frames)
    if trend.empty:
        st.info("A monthly lesson/feedback trend is unavailable because dated records are missing.")
    else:
        figure = make_subplots(specs=[[{"secondary_y": True}]])
        figure.add_trace(
            go.Bar(
                x=trend["month"],
                y=trend["completed_lessons"],
                name="Completed lessons",
                marker_color="#16a085",
            ),
            secondary_y=False,
        )
        if trend["average_rating"].notna().any():
            figure.add_trace(
                go.Scatter(
                    x=trend["month"],
                    y=trend["average_rating"],
                    name="Average feedback rating",
                    mode="lines+markers",
                    line={"color": "#e6a23c", "width": 3},
                ),
                secondary_y=True,
            )
        figure.update_layout(
            title="Monthly activity and learner feedback",
            template="plotly_white",
            height=330,
            legend={"orientation": "h", "y": 1.12},
            margin={"l": 10, "r": 10, "t": 55, "b": 10},
        )
        figure.update_yaxes(title_text="Completed lessons", secondary_y=False)
        figure.update_yaxes(title_text="Average rating (1–5)", range=[1, 5], secondary_y=True)
        st.plotly_chart(figure, width="stretch")
        st.caption(
            "This is a monthly activity and feedback trend, not a historical composite "
            "performance score; the data does not provide complete monthly evidence for every score component."
        )

    st.markdown("#### Instructor versus school component average")
    axes: list[str] = []
    selected_values: list[float] = []
    school_values: list[float] = []
    school_average = metrics.mean(numeric_only=True)
    for label, column in COMPONENT_COLUMNS.items():
        value = selected.get(column)
        average = school_average.get(column)
        if pd.notna(value) and pd.notna(average):
            axes.append(label)
            selected_values.append(float(value))
            school_values.append(float(average))
    if not axes:
        st.info("A radar comparison is unavailable because there are no shared, supported score components.")
    else:
        axes_closed = axes + [axes[0]]
        figure = go.Figure()
        figure.add_trace(
            go.Scatterpolar(
                r=selected_values + [selected_values[0]],
                theta=axes_closed,
                fill="toself",
                name=str(selected["instructor_name"]),
                line={"color": "#147d73", "width": 3},
                fillcolor="rgba(20,125,115,.16)",
            )
        )
        figure.add_trace(
            go.Scatterpolar(
                r=school_values + [school_values[0]],
                theta=axes_closed,
                fill="toself",
                name="School average",
                line={"color": "#e6a23c", "width": 2, "dash": "dot"},
                fillcolor="rgba(230,162,60,.08)",
            )
        )
        figure.update_layout(
            template="plotly_white",
            height=390,
            polar={"radialaxis": {"visible": True, "range": [0, 100]}},
            margin={"l": 45, "r": 45, "t": 25, "b": 25},
            legend={"orientation": "h", "y": -0.1},
        )
        st.plotly_chart(figure, width="stretch")
        st.caption("Unavailable components are omitted from both traces rather than plotted as zero.")


def _instructor_profile(
    frames: dict[str, pd.DataFrame],
    metrics: pd.DataFrame,
) -> None:
    st.subheader("Individual Instructor Analysis")
    if metrics.empty:
        st.warning("No instructor records are available.")
        return
    options = metrics["instructor_id"].astype(str).tolist()
    selected_id = st.selectbox(
        "Select instructor",
        options,
        format_func=lambda value: (
            f"{_name_for_id(metrics, value)} · "
            f"{metrics.loc[metrics['instructor_id'].eq(value), 'instructor_status'].iloc[0]}"
        ),
    )
    selected = metrics.loc[metrics["instructor_id"].astype(str).eq(selected_id)].iloc[0]
    st.caption(
        f"Instructor ID: `{selected['instructor_id']}` · "
        f"User ID: `{selected['user_id']}` · "
        f"Status: {selected['instructor_status']}"
    )
    score_cols = st.columns(3)
    score_cols[0].metric("Provisional score", _number(selected["performance_score"]))
    score_cols[1].metric("Rank", f"{int(selected['rank'])} / {len(metrics)}")
    score_cols[2].metric("Assigned learners", str(int(selected["assigned_learners"])))
    score_cols = st.columns(3)
    score_cols[0].metric("Completed lessons", str(int(selected["completed_lessons"])))
    score_cols[1].metric("Evidence confidence", str(selected["data_confidence"]))
    score_cols[2].metric("Score weight covered", _percent(selected["score_weight_coverage_pct"]))
    st.info(
        f"Performance category: **{selected['performance_category']}** · "
        f"score weight supported: **{selected['score_weight_coverage_pct']:.0f}%**. "
        f"{selected['confidence_notes']}"
    )
    cols = st.columns(3)
    cols[0].metric(
        "Learner feedback",
        _rating(selected["average_learner_rating"], int(selected["feedback_count"])),
    )
    cols[1].metric(
        "Licence approval",
        _percent(selected["licence_success_pct"]),
        f"{int(selected['licence_approved'])}/{int(selected['licence_decided_sample'])} decided learners",
        help="Learners attributed to the instructor who taught most of their completed lessons; PASS/FAIL from licences.csv in CSV mode.",
    )
    cols[2].metric(
        "Skill improvement",
        _percent(selected["skill_improvement_pct"]),
        f"{int(selected['skill_improvement_learner_count'])} repeat-lesson learners",
    )
    cols = st.columns(3)
    cols[0].metric(
        "Session reliability",
        _percent(selected["session_reliability_pct"]),
        f"{int(selected['session_attendance_sample'])} completed sessions",
    )
    cols[1].metric("Booking completion", _percent(selected["lesson_completion_pct"]))
    cols[2].metric("Learner engagement", _percent(selected["learner_engagement_pct"]))
    cols = st.columns(3)
    cols[0].metric("Active learner allocation", _percent(selected["active_allocation_pct"]))
    cols[1].metric(
        "Completed-session on-time starts",
        _percent(selected["on_time_start_pct"]),
        f"{int(selected['on_time_start_sample'])} sessions",
    )
    duration_delta = selected["average_duration_delta_minutes"]
    if pd.notna(duration_delta):
        cols[2].metric(
            "Actual vs booked duration",
            f"{float(duration_delta):+.1f} min",
            f"mean delta over {int(selected['duration_comparison_sample'])} completed sessions",
        )
    else:
        cols[2].metric("Actual vs booked duration", "Unavailable")
    st.caption(
        f"Learner progression: {_percent(selected['learner_progression_pct'])} "
        f"across {int(selected['progression_learner_count'])} learners with enrollment data."
    )

    _profile_charts(selected, frames, metrics)
    st.markdown("#### Licence and test evidence")
    school_result = _school_test_outcomes(frames)
    if school_result["rate_pct"] is None:
        st.info("School-wide first-attempt test success cannot be calculated from available results.")
    else:
        st.info(
            f"School-wide first-attempt test success: {school_result['passed']}/"
            f"{school_result['attempts']} = {school_result['rate_pct']:.1f}% "
            f"({school_result['sample_confidence'].lower()} sample). "
            "This result cannot be attributed to this instructor."
        )
    licences = frames.get("licences")
    if licences is not None and {"test_result"} <= set(licences.columns):
        counts = licences["test_result"].astype("string").str.upper().value_counts()
        st.caption(
            "Licence-record status distribution (school-wide; not test attempts): "
            + ", ".join(f"{status}: {count}" for status, count in counts.items())
        )


def _comparative_analytics(metrics: pd.DataFrame, frames: dict[str, pd.DataFrame]) -> None:
    st.subheader("Comparative Analytics")
    scored = metrics[pd.to_numeric(metrics["performance_score"], errors="coerce").notna()].copy()
    if scored.empty:
        st.warning("No instructor has enough available scoring evidence for a comparative score.")
    else:
        order = scored.sort_values("performance_score", ascending=True)
        ranking = px.bar(
            order,
            x="performance_score",
            y="instructor_name",
            orientation="h",
            color="performance_score",
            color_continuous_scale=["#d85c55", "#e7b54a", "#179b80"],
            range_color=[0, 100],
            hover_data=["score_weight_coverage_pct", "data_confidence"],
            labels={"performance_score": "Provisional score / 100", "instructor_name": ""},
            title="Instructor performance ranking (provisional)",
        )
        ranking.update_layout(template="plotly_white", height=max(340, 42 * len(order)), coloraxis_showscale=False)
        st.plotly_chart(ranking, width="stretch")

    left, right = st.columns(2)
    allocation = metrics[pd.to_numeric(metrics["performance_score"], errors="coerce").notna()]
    if not allocation.empty:
        scatter = px.scatter(
            allocation,
            x="assigned_learners",
            y="performance_score",
            color="instructor_status",
            size="completed_lessons",
            hover_name="instructor_name",
            hover_data=["score_weight_coverage_pct", "data_confidence"],
            labels={"assigned_learners": "Distinct learners booked", "performance_score": "Provisional score / 100"},
            title="Learner allocation versus performance",
        )
        scatter.update_layout(template="plotly_white", height=370)
        left.plotly_chart(scatter, width="stretch")
    else:
        left.info("Allocation comparison unavailable without scored instructors.")

    rating_rows = metrics[pd.to_numeric(metrics["average_learner_rating"], errors="coerce").notna()].copy()
    if not rating_rows.empty:
        rating_chart = px.bar(
            rating_rows.sort_values("average_learner_rating"),
            x="average_learner_rating",
            y="instructor_name",
            orientation="h",
            color="average_learner_rating",
            color_continuous_scale=["#d85c55", "#e7b54a", "#179b80"],
            range_color=[1, 5],
            hover_data=["feedback_count"],
            labels={"average_learner_rating": "Average rating / 5", "instructor_name": ""},
            title="Learner feedback comparison",
        )
        rating_chart.update_layout(template="plotly_white", height=370, coloraxis_showscale=False, xaxis_range=[1, 5])
        right.plotly_chart(rating_chart, width="stretch")
    else:
        right.info("No validated learner ratings are available.")

    left, right = st.columns(2)
    skill_rows = metrics[pd.to_numeric(metrics["skill_improvement_pct"], errors="coerce").notna()].copy()
    if not skill_rows.empty:
        skill_chart = px.bar(
            skill_rows.sort_values("skill_improvement_pct"),
            x="skill_improvement_pct",
            y="instructor_name",
            orientation="h",
            color="skill_improvement_pct",
            color_continuous_scale=["#d85c55", "#e7b54a", "#179b80"],
            range_color=[0, 100],
            hover_data=["skill_improvement_learner_count", "skill_improvement_change_points"],
            labels={"skill_improvement_pct": "Improvement score / 100", "instructor_name": ""},
            title="Skill change (repeat-lesson learners only)",
        )
        skill_chart.update_layout(template="plotly_white", height=370, coloraxis_showscale=False)
        left.plotly_chart(skill_chart, width="stretch")
    else:
        left.info("Insufficient repeat lesson records to compare skill change.")

    reliability_rows = metrics[pd.to_numeric(metrics["session_reliability_pct"], errors="coerce").notna()].copy()
    if not reliability_rows.empty:
        reliability_chart = px.bar(
            reliability_rows.sort_values("session_reliability_pct"),
            x="session_reliability_pct",
            y="instructor_name",
            orientation="h",
            color="session_reliability_pct",
            color_continuous_scale=["#d85c55", "#e7b54a", "#179b80"],
            range_color=[0, 100],
            hover_data=["session_attendance_sample", "on_time_start_sample"],
            labels={"session_reliability_pct": "Session reliability %", "instructor_name": ""},
            title="Session reliability comparison (lesson-level)",
        )
        reliability_chart.update_layout(template="plotly_white", height=370, coloraxis_showscale=False, xaxis_range=[0, 100])
        right.plotly_chart(reliability_chart, width="stretch")
    else:
        right.info("Session reliability comparison unavailable.")

    st.markdown("#### Instructor workload distribution")
    workload = metrics.sort_values("assigned_learners", ascending=True)
    workload_chart = px.bar(
        workload,
        x="assigned_learners",
        y="instructor_name",
        orientation="h",
        color="instructor_status",
        hover_data=["completed_lessons", "scheduled_or_completed_lessons"],
        labels={"assigned_learners": "Distinct learners booked", "instructor_name": ""},
        title="Learners allocated by instructor",
    )
    workload_chart.update_layout(template="plotly_white", height=max(320, 38 * len(workload)))
    st.plotly_chart(workload_chart, width="stretch")

    tests = frames.get("test_results")
    if tests is None or not {"attempt_number", "result", "test_type"} <= set(tests.columns):
        st.info("Instructor-level licence success comparison is unavailable: source test results lack instructor attribution.")
    else:
        attempt = pd.to_numeric(tests["attempt_number"], errors="coerce")
        result = tests["result"].astype("string").str.strip().str.upper()
        first = tests.loc[attempt.eq(1) & result.isin({"PASS", "PASSED", "FAIL", "FAILED"})].copy()
        if first.empty:
            st.info("No school-wide first-attempt test outcomes are available.")
        else:
            first["_passed"] = result.loc[first.index].isin({"PASS", "PASSED"}).astype(float)
            by_type = first.groupby("test_type", dropna=False).agg(
                pass_rate_pct=("_passed", "mean"),
                sample_size=("_passed", "size"),
            ).reset_index()
            by_type["pass_rate_pct"] *= 100
            chart = px.bar(
                by_type,
                x="test_type",
                y="pass_rate_pct",
                text="sample_size",
                hover_data=["sample_size"],
                range_y=[0, 100],
                title="School-wide first-attempt outcomes by test type (not instructor-attributed)",
                labels={"test_type": "Test type", "pass_rate_pct": "Pass rate %", "sample_size": "First attempts"},
            )
            chart.update_layout(template="plotly_white", height=330)
            st.plotly_chart(chart, width="stretch")


def _recommendations_and_quality(
    frames: dict[str, pd.DataFrame],
    sources: dict[str, str],
    warnings: list[str],
    metrics: pd.DataFrame,
    recommendations: pd.DataFrame,
) -> None:
    st.subheader("Intelligent Insights")
    if recommendations.empty:
        st.success("No evidence-based recommendations were triggered by the configured thresholds.")
    else:
        st.dataframe(recommendations, width="stretch", hide_index=True)
    st.download_button(
        "Download recommendation report CSV",
        _frame_csv(recommendations),
        file_name="instructor_recommendations.csv",
        mime="text/csv",
    )
    st.caption(
        "Recommendations are exploratory decision support, not employment decisions. "
        "Low allocation alone is never treated as poor performance; capacity suggestions "
        "require above-average provisional performance and an adequate learner sample."
    )
    st.markdown("#### Dataset and metric provenance")
    provenance = [
        {"Dataset": name, "Metrics / use": "; ".join(uses), "Loaded from": sources.get(name, "Unavailable")}
        for name, uses in DATASET_METRIC_MAP.items()
    ]
    st.dataframe(pd.DataFrame(provenance), width="stretch", hide_index=True)
    st.markdown("#### Data limitations and confidence")
    st.markdown(
        "- Instructor-level first-attempt licence success is **unavailable**: `test_results.csv` has `attempt_number` but no instructor ID; its numeric learner/licence IDs do not match the UUID tables. `licences.csv` maps learners but has no attempt number or instructor attribution.\n"
        "- Skill improvement requires repeat observations of the same learner and skill under the same instructor. Learners without repeat lesson records are not assigned an improvement value.\n"
        "- Enrollment progress has no instructor ID; it is associated through learners present in an instructor's non-cancelled bookings. Learners may therefore contribute to multiple instructors.\n"
        "- Punctuality uses actual start at or before booked start. Mean actual-minus-booked duration is shown descriptively, not scored because no acceptable duration tolerance is documented.\n"
        "- Monthly charts show completed lesson activity and feedback trends, not complete historical composite scores.\n"
        "- Performance bands are configurable internal scoring bands, not validated employment standards."
    )
    unrostered = unrostered_instructor_references(frames)
    nonzero_unrostered = {key: count for key, count in unrostered.items() if count}
    if nonzero_unrostered:
        st.warning(f"Rows referencing instructor IDs outside the roster: {nonzero_unrostered}")
    if warnings:
        st.warning("Some source datasets are unavailable or have schema/read issues:")
        for warning in warnings:
            st.write(f"- {warning}")
    st.caption("Unavailable evidence is not imputed. All instructors in instructors.csv remain on the leaderboard.")


def main() -> None:
    st.set_page_config(
        page_title="FIRSTGEAR INTELLIGENCE · Instructor Performance",
        page_icon="📊",
        layout="wide",
        initial_sidebar_state="collapsed",
    )
    _style()
    try:
        frames, sources, warnings, metrics = load_analytics()
    except (OSError, ValueError, pd.errors.ParserError) as exc:
        LOGGER.exception("Unable to initialize the instructor performance dashboard")
        st.error(f"Could not load the instructor dashboard data: {exc}")
        return
    if metrics.empty:
        st.error(
            "No instructor roster could be loaded. Check analytics/data/cleaned/instructors.csv "
            "or analytics/data/raw/instructors.csv and ensure both id and user_id columns exist."
        )
        for warning in warnings:
            st.write(f"- {warning}")
        return

    recommendations = build_recommendations(metrics)
    _header()
    source_counts = pd.Series(list(sources.values())).value_counts().to_dict()
    st.sidebar.caption(
        "Instructor performance dashboard\n\nCSV source preference: cleaned when valid, otherwise raw.\n\n"
        + " · ".join(f"{folder}: {count}" for folder, count in source_counts.items())
    )
    _overview(frames, metrics)
    st.divider()
    _leaderboard(metrics)
    st.divider()
    _instructor_profile(frames, metrics)
    st.divider()
    _comparative_analytics(metrics, frames)
    st.divider()
    _recommendations_and_quality(frames, sources, warnings, metrics, recommendations)

    if warnings:
        with st.expander("Source loading warnings"):
            for warning in warnings:
                st.write(f"- {warning}")


if __name__ == "__main__":
    main()

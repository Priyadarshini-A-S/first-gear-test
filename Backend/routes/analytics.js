// routes/analytics.js — FirstGear Intelligence (instructor performance analytics)
//
// GET /api/analytics/overview              Admin: leaderboard, comparisons, school stats, insights
// GET /api/analytics/instructors/:id       Admin (any) or Instructor (own id only): detail + trend + feedback
// GET /api/analytics/me                    Instructor: own performance with anonymous school benchmarks
// GET /api/analytics/export.csv            Admin: leaderboard export
//
// Learners and Staff have no access to employee performance analytics.

const express = require('express');
const { param, query: q } = require('express-validator');
const { query } = require('../config/db');
const { asyncHandler, validate, notFound } = require('../lib/http');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const analytics = require('../services/analyticsService');

const router = express.Router();
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.INSTRUCTOR));

const adminOnly = authorize(ROLES.ADMIN);
const refreshRule = q('refresh').optional().isBoolean();

function leaderboardRow(m) {
  return {
    instructorId: m.instructor_id,
    name: m.instructor_name,
    status: m.instructor_status,
    rank: m.rank,
    performanceScore: m.performance_score,
    performanceCategory: m.performance_category,
    dataConfidence: m.data_confidence,
    confidenceNotes: m.confidence_notes,
    scoreCoveragePct: m.score_weight_coverage_pct,
    assignedLearners: m.assigned_learners,
    completedLessons: m.completed_lessons,
    dueLessons: m.scheduled_or_completed_lessons,
    lessonCompletionPct: m.lesson_completion_pct,
    averageRating: m.average_learner_rating,
    feedbackCount: m.feedback_count,
    skillImprovementPoints: m.skill_improvement_change_points,
    skillImprovementLearners: m.skill_improvement_learner_count,
    licenceSuccessPct: m.licence_success_pct,
    licenceDecided: m.licence_decided_sample,
    licenceApproved: m.licence_approved,
    sessionReliabilityPct: m.session_reliability_pct,
    onTimeStartPct: m.on_time_start_pct,
    learnerEngagementPct: m.learner_engagement_pct,
    components: m.scoring_components,
    sampleCounts: m.sample_counts,
  };
}

function average(values) {
  const nums = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

function benchmarks(instructors) {
  return {
    performanceScore: average(instructors.map((m) => m.performance_score)),
    lessonCompletionPct: average(instructors.map((m) => m.lesson_completion_pct)),
    averageRating: average(instructors.map((m) => m.average_learner_rating)),
    sessionReliabilityPct: average(instructors.map((m) => m.session_reliability_pct)),
    licenceSuccessPct: average(instructors.map((m) => m.licence_success_pct)),
    scoredInstructors: instructors.filter((m) => m.performance_score !== null).length,
    totalInstructors: instructors.length,
  };
}

async function recentFeedback(instructorId, includeLearnerNames) {
  const { rows } = await query(
    `SELECT f.rating, f.feedback_comment, f.submitted_at, u.name AS learner_name
       FROM learner_feedback f JOIN learners l ON l.id = f.learner_id JOIN users u ON u.id = l.user_id
      WHERE f.instructor_id = $1 ORDER BY f.submitted_at DESC LIMIT 20`,
    [instructorId]
  );
  return rows.map((r) => ({
    rating: r.rating,
    comment: r.feedback_comment,
    submittedAt: r.submitted_at,
    ...(includeLearnerNames ? { learnerName: r.learner_name } : {}),
  }));
}

async function instructorDetail(result, instructorId, viewer) {
  const m = result.instructors.find((x) => x.instructor_id === instructorId);
  if (!m) throw notFound('Instructor not found.');
  return {
    generatedAt: result.generatedAt,
    methodology: result.methodology,
    instructor: leaderboardRow(m),
    trend: result.trends[instructorId] || [],
    recommendations: result.recommendations.filter((r) => r.instructor_id === instructorId).map((r) => ({
      recommendation: r.recommendation,
      evidence: r.evidence,
      dataConfidence: r.data_confidence,
    })),
    feedback: await recentFeedback(instructorId, viewer.role === ROLES.ADMIN),
    schoolBenchmarks: benchmarks(result.instructors),
  };
}

router.get(
  '/overview',
  adminOnly,
  refreshRule,
  validate,
  asyncHandler(async (req, res) => {
    const result = await analytics.getAnalytics({ refresh: req.query.refresh === 'true' });
    res.json({
      success: true,
      data: {
        generatedAt: result.generatedAt,
        asOf: result.asOf,
        methodology: result.methodology,
        school: result.school,
        benchmarks: benchmarks(result.instructors),
        leaderboard: result.instructors.map(leaderboardRow),
        recommendations: result.recommendations.map((r) => ({
          instructorId: r.instructor_id,
          instructorName: r.instructor_name,
          recommendation: r.recommendation,
          evidence: r.evidence,
          dataConfidence: r.data_confidence,
        })),
        trends: result.trends,
      },
    });
  })
);

router.get(
  '/me',
  authorize(ROLES.INSTRUCTOR),
  refreshRule,
  validate,
  asyncHandler(async (req, res) => {
    const result = await analytics.getAnalytics({ refresh: req.query.refresh === 'true' });
    const data = await instructorDetail(result, req.user.instructorId, req.user);
    // Instructors see their own rank position only, never colleagues' identities.
    data.rankedInstructors = result.instructors.filter((m) => m.rank !== null).length;
    res.json({ success: true, data });
  })
);

router.get(
  '/instructors/:id',
  param('id').isUUID(),
  refreshRule,
  validate,
  asyncHandler(async (req, res) => {
    if (req.user.role === ROLES.INSTRUCTOR && req.params.id !== req.user.instructorId) {
      throw notFound('Instructor not found.');
    }
    const result = await analytics.getAnalytics({ refresh: req.query.refresh === 'true' });
    res.json({ success: true, data: await instructorDetail(result, req.params.id, req.user) });
  })
);

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v);
  // Neutralise spreadsheet formula injection and quote when needed.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

router.get(
  '/export.csv',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const result = await analytics.getAnalytics();
    const cols = [
      ['Rank', 'rank'], ['Instructor', 'name'], ['Score', 'performanceScore'], ['Category', 'performanceCategory'],
      ['Confidence', 'dataConfidence'], ['Score coverage %', 'scoreCoveragePct'], ['Assigned learners', 'assignedLearners'],
      ['Completed lessons', 'completedLessons'], ['Completion %', 'lessonCompletionPct'], ['Avg rating', 'averageRating'],
      ['Feedback n', 'feedbackCount'], ['Skill change (pts)', 'skillImprovementPoints'], ['Licence approval %', 'licenceSuccessPct'],
      ['Licence decided n', 'licenceDecided'], ['Session reliability %', 'sessionReliabilityPct'], ['Notes', 'confidenceNotes'],
    ];
    const lines = [cols.map(([h]) => h).join(',')];
    for (const row of result.instructors.map(leaderboardRow)) {
      lines.push(cols.map(([, key]) => csvCell(row[key])).join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="firstgear-instructor-performance-${result.asOf.slice(0, 10)}.csv"`);
    res.send(`\uFEFF${lines.join('\r\n')}\r\n`);
  })
);

module.exports = router;

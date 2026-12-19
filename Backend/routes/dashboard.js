// routes/dashboard.js
// GET /api/dashboard — figures for the signed-in user's role, computed from live data.

const express = require('express');
const { query } = require('../config/db');
const { asyncHandler, money } = require('../lib/http');
const { authenticate, ROLES } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const UPCOMING_SQL = `
  SELECT b.id, b.start_at, b.end_at, b.status, b.lesson_type,
         lu.name AS learner_name, iu.name AS instructor_name, v.registration_number
    FROM bookings b
    JOIN learners l ON l.id = b.learner_id JOIN users lu ON lu.id = l.user_id
    JOIN instructors i ON i.id = b.instructor_id JOIN users iu ON iu.id = i.user_id
    JOIN vehicles v ON v.id = b.vehicle_id
   WHERE b.status = 'SCHEDULED' AND b.end_at >= LOCALTIMESTAMP`;

const lessonItem = (r) => ({
  id: r.id,
  startAt: r.start_at,
  endAt: r.end_at,
  status: r.status,
  lessonType: r.lesson_type,
  learnerName: r.learner_name,
  instructorName: r.instructor_name,
  vehicleRegistration: r.registration_number,
});

async function officeDashboard() {
  const [counts, lessonsToday, upcoming, money, alerts, recentPayments] = await Promise.all([
    query(`SELECT
             (SELECT COUNT(*) FROM learners l JOIN users u ON u.id = l.user_id WHERE u.is_active)::int AS active_learners,
             (SELECT COUNT(*) FROM enrollments WHERE status = 'ACTIVE')::int AS active_enrollments,
             (SELECT COUNT(*) FROM instructors i JOIN users u ON u.id = i.user_id WHERE u.is_active AND i.status = 'ACTIVE')::int AS active_instructors,
             (SELECT COUNT(*) FROM vehicles WHERE status = 'IN_SERVICE')::int AS vehicles_in_service,
             (SELECT COUNT(*) FROM vehicles)::int AS vehicles_total,
             (SELECT COUNT(*) FROM learners WHERE licence_status = 'APPLIED')::int AS licence_applied,
             (SELECT COUNT(*) FROM learners WHERE licence_status = 'APPROVED')::int AS licence_approved,
             (SELECT COUNT(*) FROM learners WHERE primary_instructor_id IS NULL)::int AS unassigned_learners`),
    query(`SELECT COUNT(*) FILTER (WHERE status = 'SCHEDULED')::int AS scheduled,
                  COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
                  COUNT(*) FILTER (WHERE status IN ('CANCELLED_EARLY', 'CANCELLED_LATE'))::int AS cancelled,
                  COUNT(*) FILTER (WHERE status = 'NO_SHOW')::int AS no_show
             FROM bookings WHERE start_at::date = CURRENT_DATE`),
    query(`${UPCOMING_SQL} ORDER BY b.start_at LIMIT 8`),
    query(`SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCESS'
                     AND date_trunc('month', payment_date) = date_trunc('month', LOCALTIMESTAMP)), 0) AS collected_this_month,
                  (SELECT COALESCE(SUM(GREATEST(e.agreed_price - COALESCE(p.paid, 0), 0)), 0)
                     FROM enrollments e LEFT JOIN (SELECT enrollment_id, SUM(amount) AS paid FROM payments
                                                    WHERE status = 'SUCCESS' GROUP BY 1) p ON p.enrollment_id = e.id) AS outstanding
             FROM payments`),
    query(`SELECT 'DOCUMENT' AS kind, v.registration_number || ' ' || d.document_type || ' expires ' || d.expiry_date AS message,
                  CASE WHEN d.expiry_date < CURRENT_DATE THEN 'critical' ELSE 'warning' END AS severity
             FROM vehicle_documents d JOIN vehicles v ON v.id = d.vehicle_id
            WHERE d.expiry_date <= CURRENT_DATE + 30
           UNION ALL
           SELECT 'MAINTENANCE', v.registration_number || ' is under maintenance', 'info'
             FROM vehicles v WHERE v.status = 'MAINTENANCE'
           UNION ALL
           SELECT 'PAYMENT', COUNT(*) || ' online payment(s) pending confirmation', 'info'
             FROM payments WHERE status = 'PENDING' HAVING COUNT(*) > 0
           LIMIT 10`),
    query(`SELECT p.id, p.amount, p.method, p.status, p.payment_date, u.name AS learner_name
             FROM payments p JOIN learners l ON l.id = p.learner_id JOIN users u ON u.id = l.user_id
            ORDER BY p.payment_date DESC LIMIT 6`),
  ]);
  const c = counts.rows[0];
  return {
    counts: {
      activeLearners: c.active_learners,
      activeEnrollments: c.active_enrollments,
      activeInstructors: c.active_instructors,
      vehiclesInService: c.vehicles_in_service,
      vehiclesTotal: c.vehicles_total,
      licenceApplied: c.licence_applied,
      licenceApproved: c.licence_approved,
      unassignedLearners: c.unassigned_learners,
    },
    lessonsToday: lessonsToday.rows[0],
    upcomingLessons: upcoming.rows.map(lessonItem),
    finance: { collectedThisMonth: money.rows[0].collected_this_month, outstanding: money.rows[0].outstanding },
    alerts: alerts.rows,
    recentPayments: recentPayments.rows.map((r) => ({
      id: r.id, amount: r.amount, method: r.method, status: r.status, paymentDate: r.payment_date, learnerName: r.learner_name,
    })),
  };
}

async function instructorDashboard(instructorId) {
  const [counts, upcoming, toRecord] = await Promise.all([
    query(
      `SELECT
         (SELECT COUNT(*) FROM bookings WHERE instructor_id = $1 AND status = 'SCHEDULED' AND start_at::date = CURRENT_DATE)::int AS today,
         (SELECT COUNT(*) FROM bookings WHERE instructor_id = $1 AND status = 'SCHEDULED' AND end_at >= LOCALTIMESTAMP)::int AS upcoming,
         (SELECT COUNT(*) FROM bookings WHERE instructor_id = $1 AND status = 'COMPLETED')::int AS completed,
         (SELECT COUNT(DISTINCT l.id) FROM learners l WHERE l.primary_instructor_id = $1
             OR EXISTS (SELECT 1 FROM bookings b WHERE b.learner_id = l.id AND b.instructor_id = $1
                          AND b.status = 'SCHEDULED'))::int AS learners,
         (SELECT ROUND(AVG(rating)::numeric, 2) FROM learner_feedback WHERE instructor_id = $1) AS avg_rating,
         (SELECT COUNT(*) FROM learner_feedback WHERE instructor_id = $1)::int AS feedback_count`,
      [instructorId]
    ),
    query(`${UPCOMING_SQL} AND b.instructor_id = $1 ORDER BY b.start_at LIMIT 8`, [instructorId]),
    query(
      `SELECT b.id, b.start_at, b.end_at, b.status, b.lesson_type, lu.name AS learner_name, NULL AS instructor_name,
              v.registration_number
         FROM bookings b JOIN learners l ON l.id = b.learner_id JOIN users lu ON lu.id = l.user_id
         JOIN vehicles v ON v.id = b.vehicle_id
        WHERE b.instructor_id = $1 AND (
                (b.status = 'SCHEDULED' AND b.start_at < LOCALTIMESTAMP)
             OR (b.status = 'COMPLETED' AND NOT EXISTS (SELECT 1 FROM lesson_records r WHERE r.booking_id = b.id)))
        ORDER BY b.start_at DESC LIMIT 10`,
      [instructorId]
    ),
  ]);
  const c = counts.rows[0];
  return {
    counts: {
      lessonsToday: c.today,
      upcomingLessons: c.upcoming,
      completedLessons: c.completed,
      learners: c.learners,
      averageRating: c.avg_rating,
      feedbackCount: c.feedback_count,
    },
    upcomingLessons: upcoming.rows.map(lessonItem),
    needsAttention: toRecord.rows.map(lessonItem),
  };
}

async function learnerDashboard(learnerId) {
  const [profile, upcoming, enroll, lastRecord] = await Promise.all([
    query('SELECT licence_status, licence_status_updated_at FROM learners WHERE id = $1', [learnerId]),
    query(`${UPCOMING_SQL} AND b.learner_id = $1 ORDER BY b.start_at LIMIT 5`, [learnerId]),
    query(
      `SELECT e.id, c.name AS course_name, e.total_lessons, e.completed_lessons, e.status, e.agreed_price,
              COALESCE((SELECT SUM(amount) FROM payments p WHERE p.enrollment_id = e.id AND p.status = 'SUCCESS'), 0) AS paid
         FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.learner_id = $1 ORDER BY e.enrolled_at DESC`,
      [learnerId]
    ),
    query(
      `SELECT r.skill_scores, r.remarks, r.progress_notes, b.start_at
         FROM lesson_records r JOIN bookings b ON b.id = r.booking_id
        WHERE b.learner_id = $1 ORDER BY b.start_at DESC LIMIT 1`,
      [learnerId]
    ),
  ]);
  const enrollments = enroll.rows.map((r) => ({
    id: r.id,
    courseName: r.course_name,
    totalLessons: r.total_lessons,
    completedLessons: r.completed_lessons,
    status: r.status,
    agreedPrice: r.agreed_price,
    paid: r.paid,
    balance: money(Math.max(0, r.agreed_price - r.paid)),
  }));
  return {
    licenceStatus: profile.rows[0]?.licence_status,
    licenceStatusUpdatedAt: profile.rows[0]?.licence_status_updated_at,
    upcomingLessons: upcoming.rows.map(lessonItem),
    enrollments,
    outstandingBalance: money(enrollments.reduce((s, e) => s + e.balance, 0)),
    latestAssessment: lastRecord.rows[0]
      ? {
          skillScores: lastRecord.rows[0].skill_scores,
          remarks: lastRecord.rows[0].remarks,
          progressNotes: lastRecord.rows[0].progress_notes,
          lessonDate: lastRecord.rows[0].start_at,
        }
      : null,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { role } = req.user;
    let data;
    if (role === ROLES.ADMIN || role === ROLES.STAFF) data = await officeDashboard();
    else if (role === ROLES.INSTRUCTOR) data = await instructorDashboard(req.user.instructorId);
    else data = await learnerDashboard(req.user.learnerId);
    res.json({ success: true, data: { role, ...data } });
  })
);

module.exports = router;

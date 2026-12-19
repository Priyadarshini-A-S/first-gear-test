// routes/lessons.js
// Lesson management (stored in `bookings`).
//
// GET    /api/lessons                    list (office: all, instructor: own, learner: own)
// GET    /api/lessons/:id                detail (ownership enforced)
// POST   /api/lessons/check-conflicts    dry-run conflict check (office)
// POST   /api/lessons                    schedule (office)
// PATCH  /api/lessons/:id                reschedule / reassign instructor or vehicle (office)
// POST   /api/lessons/:id/cancel         cancel (office, or the learner for their own lesson)
// POST   /api/lessons/:id/complete       mark completed (+ optional record) (assigned instructor, office)
// POST   /api/lessons/:id/no-show        mark learner absent (assigned instructor, office)
// PUT    /api/lessons/:id/record         notes, feedback, skill assessment (assigned instructor, office)
// POST   /api/lessons/:id/feedback       learner rates a completed lesson (learner, once)

const express = require('express');
const { body, query: q, param } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const {
  asyncHandler, validate, pagination, paged, sortClause, badRequest, forbidden, notFound, conflict,
} = require('../lib/http');
const { authenticate, authorize, ROLES, isOffice } = require('../middleware/auth');
const lessons = require('../services/lessonService');

const router = express.Router();
router.use(authenticate);

const SKILLS = ['vehicle_control', 'steering', 'road_awareness', 'parking'];

const LESSON_SELECT = `
  SELECT b.id, b.learner_id, b.instructor_id, b.vehicle_id, b.enrollment_id,
         b.start_at, b.end_at, b.status, b.lesson_type, b.notes,
         b.cancellation_reason, b.cancelled_at, b.completed_at, b.created_at,
         (EXTRACT(EPOCH FROM (b.end_at - b.start_at)) / 60)::int AS duration_minutes,
         lu.name AS learner_name, lu.phone AS learner_phone,
         iu.name AS instructor_name,
         v.registration_number AS vehicle_registration, v.model AS vehicle_model, v.vehicle_type,
         c.name AS course_name,
         lr.id AS record_id, lr.topics AS record_topics, lr.skill_scores AS record_skill_scores,
         lr.remarks AS record_remarks, lr.progress_notes AS record_progress_notes, lr.rating AS record_rating,
         lr.updated_at AS record_updated_at,
         lf.rating AS learner_rating, lf.feedback_comment AS learner_comment
    FROM bookings b
    JOIN learners l ON l.id = b.learner_id
    JOIN users lu ON lu.id = l.user_id
    JOIN instructors i ON i.id = b.instructor_id
    JOIN users iu ON iu.id = i.user_id
    JOIN vehicles v ON v.id = b.vehicle_id
    LEFT JOIN enrollments e ON e.id = b.enrollment_id
    LEFT JOIN courses c ON c.id = e.course_id
    LEFT JOIN lesson_records lr ON lr.booking_id = b.id
    LEFT JOIN learner_feedback lf ON lf.booking_id = b.id`;

function shape(row, viewer) {
  const lesson = {
    id: row.id,
    learnerId: row.learner_id,
    instructorId: row.instructor_id,
    vehicleId: row.vehicle_id,
    enrollmentId: row.enrollment_id,
    startAt: row.start_at,
    endAt: row.end_at,
    durationMinutes: row.duration_minutes,
    status: row.status,
    lessonType: row.lesson_type,
    notes: row.notes,
    cancellationReason: row.cancellation_reason,
    cancelledAt: row.cancelled_at,
    completedAt: row.completed_at,
    learnerName: row.learner_name,
    instructorName: row.instructor_name,
    vehicleRegistration: row.vehicle_registration,
    vehicleModel: row.vehicle_model,
    vehicleType: row.vehicle_type,
    courseName: row.course_name,
    record: row.record_id
      ? {
          id: row.record_id,
          topics: row.record_topics,
          skillScores: row.record_skill_scores,
          remarks: row.record_remarks,
          progressNotes: row.record_progress_notes,
          rating: row.record_rating,
          updatedAt: row.record_updated_at,
        }
      : null,
    learnerFeedback: row.learner_rating ? { rating: row.learner_rating, comment: row.learner_comment } : null,
  };
  // Phone numbers are only needed by staff/instructors.
  if (viewer.role !== ROLES.LEARNER) lesson.learnerPhone = row.learner_phone;
  return lesson;
}

/** Adds role scoping to a WHERE clause list. */
function scopeFilter(user, where, params) {
  if (user.role === ROLES.INSTRUCTOR) {
    params.push(user.instructorId);
    where.push(`b.instructor_id = $${params.length}`);
  } else if (user.role === ROLES.LEARNER) {
    params.push(user.learnerId);
    where.push(`b.learner_id = $${params.length}`);
  }
}

async function loadLesson(id, client = { query }) {
  const { rows } = await client.query(`${LESSON_SELECT} WHERE b.id = $1`, [id]);
  return rows[0] || null;
}

function assertCanView(user, row) {
  if (isOffice(user)) return;
  if (user.role === ROLES.INSTRUCTOR && row.instructor_id === user.instructorId) return;
  if (user.role === ROLES.LEARNER && row.learner_id === user.learnerId) return;
  throw notFound('Lesson not found.'); // do not reveal existence of others' lessons
}

function assertCanTeach(user, row) {
  if (isOffice(user)) return;
  if (user.role === ROLES.INSTRUCTOR && row.instructor_id === user.instructorId) return;
  throw forbidden('Only the assigned instructor or the office can update this lesson.');
}

// ---------------------------------------------------------------------------
router.get(
  '/',
  q('status').optional().isIn(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'CANCELLED_EARLY', 'CANCELLED_LATE', 'NO_SHOW', 'UPCOMING', 'PAST']),
  q('from').optional().isISO8601(),
  q('to').optional().isISO8601(),
  q(['learnerId', 'instructorId', 'vehicleId']).optional().isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    scopeFilter(req.user, where, params);
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };
    const { status, from, to, learnerId, instructorId, vehicleId, search } = req.query;
    if (status === 'CANCELLED') where.push("b.status IN ('CANCELLED_EARLY', 'CANCELLED_LATE')");
    else if (status === 'UPCOMING') where.push("b.status = 'SCHEDULED' AND b.end_at >= LOCALTIMESTAMP");
    else if (status === 'PAST') where.push('b.end_at < LOCALTIMESTAMP');
    else if (status) add('b.status = ?', status);
    if (from) add('b.start_at >= ?::timestamp', from);
    if (to) add('b.start_at < (?::date + 1)', to.slice(0, 10));
    if (learnerId) add('b.learner_id = ?', learnerId);
    if (instructorId) add('b.instructor_id = ?', instructorId);
    if (vehicleId) add('b.vehicle_id = ?', vehicleId);
    if (search) {
      params.push(`%${String(search).slice(0, 100)}%`);
      const n = params.length;
      where.push(`(lu.name ILIKE $${n} OR iu.name ILIKE $${n} OR v.registration_number ILIKE $${n})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const order = sortClause(
      req,
      { startAt: 'b.start_at', status: 'b.status', learner: 'lu.name', instructor: 'iu.name' },
      status === 'UPCOMING' ? 'b.start_at ASC' : 'b.start_at DESC'
    );
    const pg = pagination(req, { defaultSize: 50, maxSize: 500 });
    const [list, count] = await Promise.all([
      query(`${LESSON_SELECT} ${whereSql} ORDER BY ${order}, b.id LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(
        `SELECT COUNT(*)::int AS total FROM bookings b
           JOIN learners l ON l.id = b.learner_id JOIN users lu ON lu.id = l.user_id
           JOIN instructors i ON i.id = b.instructor_id JOIN users iu ON iu.id = i.user_id
           JOIN vehicles v ON v.id = b.vehicle_id ${whereSql}`,
        params
      ),
    ]);
    res.json({ success: true, ...paged(list.rows.map((r) => shape(r, req.user)), count.rows[0].total, pg) });
  })
);

router.get(
  '/:id',
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const row = await loadLesson(req.params.id);
    if (!row) throw notFound('Lesson not found.');
    assertCanView(req.user, row);
    res.json({ success: true, data: shape(row, req.user) });
  })
);

const slotRules = [
  body('learnerId').isUUID().withMessage('Select a learner.'),
  body('instructorId').isUUID().withMessage('Select an instructor.'),
  body('vehicleId').isUUID().withMessage('Select a vehicle.'),
  body('enrollmentId').optional({ values: 'null' }).isUUID(),
  body('startAt').isString().notEmpty().withMessage('Start time is required.'),
  body('endAt').isString().notEmpty().withMessage('End time is required.'),
  body('lessonType').optional().isIn(lessons.LESSON_TYPES),
  body('notes').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
];

router.post(
  '/check-conflicts',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  body('learnerId').isUUID(),
  body('instructorId').isUUID(),
  body('vehicleId').isUUID(),
  body('startAt').isString(),
  body('endAt').isString(),
  body('excludeLessonId').optional({ values: 'null' }).isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const start = lessons.parseLocal(req.body.startAt, 'startAt');
    const end = lessons.parseLocal(req.body.endAt, 'endAt');
    const conflicts = await lessons.findConflicts({ query }, {
      learnerId: req.body.learnerId,
      instructorId: req.body.instructorId,
      vehicleId: req.body.vehicleId,
      startAt: start.text,
      endAt: end.text,
      excludeId: req.body.excludeLessonId,
    });
    res.json({ success: true, data: { available: conflicts.length === 0, conflicts } });
  })
);

router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  slotRules,
  validate,
  asyncHandler(async (req, res) => {
    const id = await withTransaction(async (client) => {
      // Default to the learner's single active enrollment when not specified.
      let enrollmentId = req.body.enrollmentId || null;
      if (!enrollmentId) {
        const { rows } = await client.query(
          "SELECT id FROM enrollments WHERE learner_id = $1 AND status = 'ACTIVE'",
          [req.body.learnerId]
        );
        if (rows.length === 1) enrollmentId = rows[0].id;
        else if (rows.length > 1) throw badRequest('This learner has several active enrollments. Choose which course the lesson is for.');
        else throw badRequest('This learner has no active enrollment. Enroll them in a course before scheduling lessons.');
      }
      const slot = await lessons.validateLessonSlot(client, { ...req.body, enrollmentId });
      const { rows } = await client.query(
        `INSERT INTO bookings (learner_id, instructor_id, vehicle_id, enrollment_id, start_at, end_at,
                               status, lesson_type, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 'SCHEDULED', $7, $8, $9) RETURNING id`,
        [req.body.learnerId, req.body.instructorId, req.body.vehicleId, enrollmentId, slot.startAt, slot.endAt,
          req.body.lessonType || 'PRACTICAL', req.body.notes || null, req.user.id]
      );
      return rows[0].id;
    });
    res.status(201).json({ success: true, message: 'Lesson scheduled.', data: shape(await loadLesson(id), req.user) });
  })
);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.STAFF),
  param('id').isUUID(),
  body(['instructorId', 'vehicleId']).optional().isUUID(),
  body(['startAt', 'endAt']).optional().isString(),
  body('lessonType').optional().isIn(lessons.LESSON_TYPES),
  body('notes').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
      const current = rows[0];
      if (!current) throw notFound('Lesson not found.');
      if (current.status !== 'SCHEDULED') throw conflict(`Only scheduled lessons can be changed (this lesson is ${current.status}).`);
      const next = {
        learnerId: current.learner_id,
        instructorId: req.body.instructorId || current.instructor_id,
        vehicleId: req.body.vehicleId || current.vehicle_id,
        enrollmentId: current.enrollment_id,
        startAt: req.body.startAt || current.start_at,
        endAt: req.body.endAt || current.end_at,
        lessonType: req.body.lessonType || current.lesson_type,
      };
      const slot = await lessons.validateLessonSlot(client, next, { excludeId: current.id });
      await client.query(
        `UPDATE bookings SET instructor_id = $1, vehicle_id = $2, start_at = $3, end_at = $4,
                lesson_type = $5, notes = COALESCE($6, notes), updated_at = NOW()
          WHERE id = $7`,
        [next.instructorId, next.vehicleId, slot.startAt, slot.endAt, next.lessonType, req.body.notes ?? null, current.id]
      );
    });
    res.json({ success: true, message: 'Lesson updated.', data: shape(await loadLesson(req.params.id), req.user) });
  })
);

router.post(
  '/:id/cancel',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.LEARNER),
  param('id').isUUID(),
  body('reason').optional({ values: 'null' }).isString().isLength({ max: 500 }),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
      const lesson = rows[0];
      if (!lesson) throw notFound('Lesson not found.');
      if (req.user.role === ROLES.LEARNER && lesson.learner_id !== req.user.learnerId) throw notFound('Lesson not found.');
      if (lesson.status !== 'SCHEDULED') throw conflict(`This lesson is already ${lesson.status.toLowerCase().replace('_', ' ')}.`);
      const started = await client.query('SELECT $1::timestamp <= LOCALTIMESTAMP AS started', [lesson.start_at]);
      if (started.rows[0].started && req.user.role === ROLES.LEARNER) {
        throw badRequest('This lesson has already started. Please contact the office.');
      }
      const status = await lessons.cancellationStatus(client, lesson.start_at);
      await client.query(
        `UPDATE bookings SET status = $1, cancellation_reason = $2, cancelled_at = NOW(), cancelled_by = $3, updated_at = NOW()
          WHERE id = $4`,
        [status, req.body.reason || null, req.user.id, lesson.id]
      );
    });
    res.json({ success: true, message: 'Lesson cancelled.', data: shape(await loadLesson(req.params.id), req.user) });
  })
);

function validateSkillScores(scores) {
  if (scores === undefined || scores === null) return null;
  if (typeof scores !== 'object' || Array.isArray(scores)) throw badRequest('skillScores must be an object.');
  const clean = {};
  for (const [key, value] of Object.entries(scores)) {
    if (!SKILLS.includes(key)) throw badRequest(`Unknown skill "${key}". Allowed: ${SKILLS.join(', ')}.`);
    if (value === null || value === '') continue;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw badRequest(`${key.replace('_', ' ')} must be a whole number from 1 to 5.`);
    clean[key] = n;
  }
  return clean;
}

const recordRules = [
  body('topics').optional({ values: 'null' }).isString().isLength({ max: 500 }),
  body('remarks').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
  body('progressNotes').optional({ values: 'null' }).isString().isLength({ max: 2000 }),
  body('rating').optional({ values: 'null' }).isInt({ min: 1, max: 5 }),
];

async function upsertRecord(client, lesson, input) {
  const scores = validateSkillScores(input.skillScores);
  const existing = await client.query('SELECT id, skill_scores FROM lesson_records WHERE booking_id = $1', [lesson.id]);
  if (existing.rows[0]) {
    await client.query(
      `UPDATE lesson_records
          SET topics = COALESCE($1, topics), skill_scores = COALESCE($2, skill_scores),
              remarks = COALESCE($3, remarks), progress_notes = COALESCE($4, progress_notes),
              rating = COALESCE($5, rating), updated_at = NOW()
        WHERE booking_id = $6`,
      [input.topics ?? null, scores ? JSON.stringify(scores) : null, input.remarks ?? null,
        input.progressNotes ?? null, input.rating ?? null, lesson.id]
    );
  } else {
    await client.query(
      `INSERT INTO lesson_records (booking_id, instructor_id, topics, skill_scores, remarks, progress_notes, rating)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [lesson.id, lesson.instructor_id, input.topics || '', JSON.stringify(scores || {}),
        input.remarks || null, input.progressNotes || null, input.rating ?? null]
    );
  }
}

router.post(
  '/:id/complete',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.INSTRUCTOR),
  param('id').isUUID(),
  recordRules,
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
      const lesson = rows[0];
      if (!lesson) throw notFound('Lesson not found.');
      assertCanTeach(req.user, lesson);
      if (lesson.status !== 'SCHEDULED') throw conflict(`This lesson is already ${lesson.status.toLowerCase().replace('_', ' ')}.`);
      const started = await client.query('SELECT $1::timestamp <= LOCALTIMESTAMP AS started', [lesson.start_at]);
      if (!started.rows[0].started) throw badRequest('A lesson can only be marked completed after it has started.');
      await client.query(
        "UPDATE bookings SET status = 'COMPLETED', completed_at = NOW(), updated_at = NOW() WHERE id = $1",
        [lesson.id]
      );
      await lessons.recordLessonCompletion(client, lesson.enrollment_id);
      const hasRecordInput = ['topics', 'remarks', 'progressNotes', 'rating', 'skillScores'].some((k) => req.body[k] != null);
      if (hasRecordInput) await upsertRecord(client, lesson, req.body);
    });
    res.json({ success: true, message: 'Lesson marked as completed.', data: shape(await loadLesson(req.params.id), req.user) });
  })
);

router.post(
  '/:id/no-show',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.INSTRUCTOR),
  param('id').isUUID(),
  body('reason').optional({ values: 'null' }).isString().isLength({ max: 500 }),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
      const lesson = rows[0];
      if (!lesson) throw notFound('Lesson not found.');
      assertCanTeach(req.user, lesson);
      if (lesson.status !== 'SCHEDULED') throw conflict(`This lesson is already ${lesson.status.toLowerCase().replace('_', ' ')}.`);
      const started = await client.query('SELECT $1::timestamp <= LOCALTIMESTAMP AS started', [lesson.start_at]);
      if (!started.rows[0].started) throw badRequest('A learner can only be marked absent once the lesson time has started.');
      await client.query(
        `UPDATE bookings SET status = 'NO_SHOW', notes = COALESCE($1, notes), updated_at = NOW() WHERE id = $2`,
        [req.body.reason || null, lesson.id]
      );
    });
    res.json({ success: true, message: 'Learner marked as absent.', data: shape(await loadLesson(req.params.id), req.user) });
  })
);

router.put(
  '/:id/record',
  authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.INSTRUCTOR),
  param('id').isUUID(),
  recordRules,
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [req.params.id]);
      const lesson = rows[0];
      if (!lesson) throw notFound('Lesson not found.');
      assertCanTeach(req.user, lesson);
      if (lesson.status !== 'COMPLETED') throw badRequest('Lesson notes and assessments can only be recorded for completed lessons.');
      await upsertRecord(client, lesson, req.body);
    });
    res.json({ success: true, message: 'Lesson record saved.', data: shape(await loadLesson(req.params.id), req.user) });
  })
);

router.post(
  '/:id/feedback',
  authorize(ROLES.LEARNER),
  param('id').isUUID(),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5.'),
  body('comment').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
  validate,
  asyncHandler(async (req, res) => {
    await withTransaction(async (client) => {
      const row = await loadLesson(req.params.id, client);
      if (!row || row.learner_id !== req.user.learnerId) throw notFound('Lesson not found.');
      if (row.status !== 'COMPLETED') throw badRequest('You can rate a lesson after it has been completed.');
      if (!row.record_id) throw badRequest('Feedback opens once your instructor has recorded this lesson.');
      if (row.learner_rating) throw conflict('You have already rated this lesson.');
      await client.query(
        `INSERT INTO learner_feedback (lesson_record_id, booking_id, learner_id, instructor_id, rating, feedback_comment)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.record_id, row.id, row.learner_id, row.instructor_id, req.body.rating, req.body.comment || null]
      );
    });
    res.status(201).json({ success: true, message: 'Thanks for your feedback.', data: shape(await loadLesson(req.params.id), req.user) });
  })
);

module.exports = router;

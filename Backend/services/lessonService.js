// services/lessonService.js
// Scheduling rules for lessons (stored in the `bookings` table).
//
// Rules enforced on the server:
//   * a learner, an instructor and a vehicle can never have overlapping
//     active lessons (SCHEDULED / COMPLETED / NO_SHOW)
//   * the instructor must be ACTIVE and qualified for the vehicle type
//   * the vehicle must be IN_SERVICE and match the course vehicle type
//   * the enrollment must belong to the learner, be ACTIVE and have lessons left
//   * lessons are 15-240 minutes, start in the future, within operating hours
//
// Checks run inside a transaction holding advisory locks on the learner,
// instructor and vehicle, so two concurrent requests cannot both pass the
// overlap check. When btree_gist is available, exclusion constraints added in
// migration 001 provide a second, database-level guarantee.

const { badRequest, conflict, notFound } = require('../lib/http');

const ACTIVE_STATUSES = ['SCHEDULED', 'COMPLETED', 'NO_SHOW'];
const LESSON_TYPES = ['PRACTICAL', 'THEORY', 'MOCK_TEST', 'ASSESSMENT'];
const LATE_CANCEL_HOURS = Number(process.env.LATE_CANCELLATION_HOURS) || 24;
const OPEN_HOUR = Number(process.env.LESSON_DAY_START_HOUR ?? 6);
const CLOSE_HOUR = Number(process.env.LESSON_DAY_END_HOUR ?? 21);

const QUALIFICATION_FOR = { CAR: 'LMV', TWO_WHEELER: 'MCWG' };

/** Parses 'YYYY-MM-DDTHH:mm[:ss]' local wall-clock time. Returns a normalized string. */
function parseLocal(value, field) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || '').trim());
  if (!m) throw badRequest(`${field} must be a local date-time like 2026-12-24T09:30.`);
  const [, y, mo, d, h, mi, s = '00'] = m;
  const date = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  if (date.getUTCMonth() !== +mo - 1 || date.getUTCDate() !== +d || +h > 23 || +mi > 59) {
    throw badRequest(`${field} is not a valid date/time.`);
  }
  return { text: `${y}-${mo}-${d}T${h}:${mi}:${s}`, minutesOfDay: +h * 60 + +mi, date };
}

async function lockResources(client, ids) {
  // Sorted to avoid lock-order deadlocks between concurrent requests.
  const keys = [...new Set(ids.filter(Boolean))].sort();
  for (const key of keys) {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`lesson-resource:${key}`]);
  }
}

/**
 * Returns overlapping active lessons for the learner, instructor or vehicle.
 */
async function findConflicts(client, { learnerId, instructorId, vehicleId, startAt, endAt, excludeId }) {
  const { rows } = await client.query(
    `SELECT b.id, b.start_at, b.end_at, b.status,
            CASE WHEN b.learner_id = $1 THEN 'learner'
                 WHEN b.instructor_id = $2 THEN 'instructor'
                 ELSE 'vehicle' END AS resource,
            b.learner_id = $1 AS learner_clash,
            b.instructor_id = $2 AS instructor_clash,
            b.vehicle_id = $3 AS vehicle_clash,
            lu.name AS learner_name, iu.name AS instructor_name, v.registration_number
       FROM bookings b
       JOIN learners l ON l.id = b.learner_id JOIN users lu ON lu.id = l.user_id
       JOIN instructors i ON i.id = b.instructor_id JOIN users iu ON iu.id = i.user_id
       JOIN vehicles v ON v.id = b.vehicle_id
      WHERE b.status = ANY($6)
        AND (b.learner_id = $1 OR b.instructor_id = $2 OR b.vehicle_id = $3)
        AND b.start_at < $5::timestamp AND $4::timestamp < b.end_at
        AND ($7::uuid IS NULL OR b.id <> $7::uuid)
      ORDER BY b.start_at`,
    [learnerId, instructorId, vehicleId, startAt, endAt, ACTIVE_STATUSES, excludeId || null]
  );
  return rows.map((r) => {
    const resources = [];
    if (r.learner_clash) resources.push('learner');
    if (r.instructor_clash) resources.push('instructor');
    if (r.vehicle_clash) resources.push('vehicle');
    return {
      lessonId: r.id,
      startAt: r.start_at,
      endAt: r.end_at,
      status: r.status,
      resources,
      message: `${resources.join(', ')} already booked ${r.start_at.slice(0, 16).replace('T', ' ')}-${r.end_at.slice(11, 16)} (${r.learner_name} with ${r.instructor_name}, ${r.registration_number})`,
    };
  });
}

/**
 * Validates every business rule for a proposed lesson. Returns resolved info.
 * Throws HttpError (400/404/409) when the lesson cannot be scheduled.
 */
async function validateLessonSlot(client, input, { excludeId, allowPast = false } = {}) {
  const start = parseLocal(input.startAt, 'startAt');
  const end = parseLocal(input.endAt, 'endAt');
  const duration = (end.date - start.date) / 60000;
  if (duration <= 0) throw badRequest('Lesson end time must be after the start time.');
  if (duration < 15 || duration > 240) throw badRequest('Lessons must be between 15 and 240 minutes long.');
  if (start.text.slice(0, 10) !== end.text.slice(0, 10)) throw badRequest('A lesson must start and end on the same day.');
  if (start.minutesOfDay < OPEN_HOUR * 60 || end.minutesOfDay > CLOSE_HOUR * 60) {
    throw badRequest(`Lessons must be scheduled between ${String(OPEN_HOUR).padStart(2, '0')}:00 and ${String(CLOSE_HOUR).padStart(2, '0')}:00.`);
  }
  if (input.lessonType && !LESSON_TYPES.includes(input.lessonType)) {
    throw badRequest(`lessonType must be one of ${LESSON_TYPES.join(', ')}.`);
  }
  if (!allowPast) {
    const { rows } = await client.query('SELECT $1::timestamp <= LOCALTIMESTAMP AS in_past', [start.text]);
    if (rows[0].in_past) throw badRequest('Lessons can only be scheduled in the future.');
  }

  await lockResources(client, [input.learnerId, input.instructorId, input.vehicleId]);

  const [learnerRes, instructorRes, vehicleRes] = await Promise.all([
    client.query(
      `SELECT l.id, u.is_active FROM learners l JOIN users u ON u.id = l.user_id WHERE l.id = $1`,
      [input.learnerId]
    ),
    client.query(
      `SELECT i.id, i.status, i.qualification, u.is_active, u.name
         FROM instructors i JOIN users u ON u.id = i.user_id WHERE i.id = $1`,
      [input.instructorId]
    ),
    client.query('SELECT id, status, vehicle_type, registration_number FROM vehicles WHERE id = $1', [input.vehicleId]),
  ]);
  const learner = learnerRes.rows[0];
  const instructor = instructorRes.rows[0];
  const vehicle = vehicleRes.rows[0];
  if (!learner) throw notFound('Learner not found.');
  if (!instructor) throw notFound('Instructor not found.');
  if (!vehicle) throw notFound('Vehicle not found.');
  if (!learner.is_active) throw badRequest('This learner account is deactivated.');
  if (!instructor.is_active || instructor.status !== 'ACTIVE') {
    throw badRequest(`${instructor.name} is not available (status ${instructor.status}).`);
  }
  if (vehicle.status !== 'IN_SERVICE') {
    throw badRequest(`Vehicle ${vehicle.registration_number} is not in service (status ${vehicle.status}).`);
  }
  const needed = QUALIFICATION_FOR[vehicle.vehicle_type];
  const quals = String(instructor.qualification || '').toUpperCase().split(/[\s,]+/);
  if (needed && !quals.includes(needed)) {
    throw badRequest(`${instructor.name} is not qualified for ${vehicle.vehicle_type.replace('_', '-').toLowerCase()} lessons (requires ${needed}).`);
  }

  let enrollment = null;
  if (input.enrollmentId) {
    const { rows } = await client.query(
      `SELECT e.id, e.learner_id, e.status, e.total_lessons, c.vehicle_type, c.lesson_duration, c.name AS course_name,
              (SELECT COUNT(*) FROM bookings b
                 WHERE b.enrollment_id = e.id AND b.status IN ('SCHEDULED', 'COMPLETED')
                   AND ($2::uuid IS NULL OR b.id <> $2::uuid))::int AS used_lessons
         FROM enrollments e JOIN courses c ON c.id = e.course_id
        WHERE e.id = $1
        FOR UPDATE OF e`,
      [input.enrollmentId, excludeId || null]
    );
    enrollment = rows[0];
    if (!enrollment) throw notFound('Enrollment not found.');
    if (enrollment.learner_id !== input.learnerId) throw badRequest('The enrollment does not belong to this learner.');
    if (enrollment.status !== 'ACTIVE') throw badRequest(`The enrollment is ${enrollment.status.toLowerCase()}; only active enrollments can be scheduled.`);
    if (enrollment.vehicle_type !== vehicle.vehicle_type) {
      throw badRequest(`${enrollment.course_name} requires a ${enrollment.vehicle_type.replace('_', '-').toLowerCase()} vehicle.`);
    }
    if (enrollment.used_lessons >= enrollment.total_lessons) {
      throw badRequest(`All ${enrollment.total_lessons} lessons for ${enrollment.course_name} are already scheduled or completed.`);
    }
  }

  const conflicts = await findConflicts(client, {
    learnerId: input.learnerId,
    instructorId: input.instructorId,
    vehicleId: input.vehicleId,
    startAt: start.text,
    endAt: end.text,
    excludeId,
  });
  if (conflicts.length) {
    throw conflict('This lesson conflicts with existing bookings.', conflicts);
  }

  return { startAt: start.text, endAt: end.text, durationMinutes: duration, enrollment, vehicle };
}

/** Classifies a cancellation as early or late relative to the lesson start. */
async function cancellationStatus(client, startAt) {
  const { rows } = await client.query(
    `SELECT ($1::timestamp - LOCALTIMESTAMP) < make_interval(hours => $2) AS is_late`,
    [startAt, LATE_CANCEL_HOURS]
  );
  return rows[0].is_late ? 'CANCELLED_LATE' : 'CANCELLED_EARLY';
}

/** Keeps enrollments.completed_lessons and status consistent after a lesson completes. */
async function recordLessonCompletion(client, enrollmentId) {
  if (!enrollmentId) return;
  await client.query(
    `UPDATE enrollments
        SET completed_lessons = LEAST(total_lessons, completed_lessons + 1),
            status = CASE WHEN LEAST(total_lessons, completed_lessons + 1) >= total_lessons THEN 'COMPLETED' ELSE status END,
            updated_at = NOW()
      WHERE id = $1`,
    [enrollmentId]
  );
}

module.exports = {
  ACTIVE_STATUSES,
  LESSON_TYPES,
  LATE_CANCEL_HOURS,
  parseLocal,
  findConflicts,
  validateLessonSlot,
  cancellationStatus,
  recordLessonCompletion,
  lockResources,
};

// tests/api.test.js — end-to-end API tests against a real PostgreSQL database.
// Run: TEST_DATABASE_URL=postgresql://.../firstgear_test npm test

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { requireTestDb, startApp, stopApp, api, login, db, futureSlot } = require('./helpers');

const ADMIN = 'admin1@gearup360.demo';
const STAFF = 'staff2@gearup360.demo';
const INSTRUCTOR = 'instructor1@gearup360.demo';
const LEARNER = 'learner001@example.test';

let enabled = true;
const S = {}; // shared session state

before(async (t) => {
  enabled = Boolean(process.env.TEST_DATABASE_URL);
  if (!enabled) return;
  await startApp();
  S.admin = await login(ADMIN);
  S.staff = await login(STAFF);
  S.instructor = await login(INSTRUCTOR);
  S.learner = await login(LEARNER);
});
after(async () => {
  if (enabled) await stopApp();
});

describe('authentication', () => {
  test('rejects bad credentials and unknown emails with the same message', async (t) => {
    if (!requireTestDb(t)) return;
    const a = await api('POST', '/api/auth/login', { body: { email: ADMIN, password: 'wrong-pass1' } });
    const b = await api('POST', '/api/auth/login', { body: { email: 'nobody@example.test', password: 'wrong-pass1' } });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.message, b.body.message);
  });

  test('validates input', async (t) => {
    if (!requireTestDb(t)) return;
    const r = await api('POST', '/api/auth/login', { body: { email: 'not-an-email' } });
    assert.equal(r.status, 400);
    assert.ok(Array.isArray(r.body.details));
  });

  test('requires a token and rejects tampered tokens', async (t) => {
    if (!requireTestDb(t)) return;
    assert.equal((await api('GET', '/api/auth/me')).status, 401);
    const tampered = `${S.learner.token.slice(0, -3)}abc`;
    assert.equal((await api('GET', '/api/auth/me', { token: tampered })).status, 401);
    const me = await api('GET', '/api/auth/me', { token: S.learner.token });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.role, 'LEARNER');
    assert.ok(me.body.data.learnerId);
  });

  test('bootstrap-admin is closed once an admin exists', async (t) => {
    if (!requireTestDb(t)) return;
    const r = await api('POST', '/api/auth/bootstrap-admin', {
      body: { name: 'Mallory', email: 'mallory@example.test', phone: '+919000000999', password: 'Password123' },
    });
    assert.equal(r.status, 403);
  });

  test('deactivated users are signed out immediately', async (t) => {
    if (!requireTestDb(t)) return;
    const created = await api('POST', '/api/users', {
      token: S.admin.token,
      body: { name: 'Temp Staff', email: 'temp.staff@example.test', phone: '+919000000123', role: 'STAFF', password: 'Password123' },
    });
    assert.equal(created.status, 201);
    const session = await login('temp.staff@example.test', 'Password123');
    assert.equal((await api('GET', '/api/auth/me', { token: session.token })).status, 200);
    const off = await api('PATCH', `/api/users/${created.body.data.id}/status`, { token: S.admin.token, body: { isActive: false } });
    assert.equal(off.status, 200);
    assert.equal((await api('GET', '/api/auth/me', { token: session.token })).status, 401);
    const relogin = await api('POST', '/api/auth/login', { body: { email: 'temp.staff@example.test', password: 'Password123' } });
    assert.equal(relogin.status, 401);
  });

  test('password change invalidates older tokens', async (t) => {
    if (!requireTestDb(t)) return;
    const s = await login('learner002@example.test');
    const changed = await api('POST', '/api/auth/change-password', {
      token: s.token, body: { currentPassword: 'FirstGear@123', newPassword: 'NewPass2026' },
    });
    assert.equal(changed.status, 200);
    assert.equal((await api('GET', '/api/auth/me', { token: s.token })).status, 401);
    assert.equal((await api('GET', '/api/auth/me', { token: changed.body.data.token })).status, 200);
  });
});

describe('role-based access control', () => {
  const cases = [
    ['learner cannot list learners', 'learner', 'GET', '/api/learners', 403],
    ['learner cannot list users', 'learner', 'GET', '/api/users', 403],
    ['learner cannot see analytics', 'learner', 'GET', '/api/analytics/overview', 403],
    ['learner cannot schedule lessons', 'learner', 'POST', '/api/lessons', 403],
    ['instructor cannot see payments', 'instructor', 'GET', '/api/payments', 403],
    ['instructor cannot see payment summary', 'instructor', 'GET', '/api/payments/summary', 403],
    ['instructor cannot manage users', 'instructor', 'GET', '/api/users', 403],
    ['instructor cannot see school analytics overview', 'instructor', 'GET', '/api/analytics/overview', 403],
    ['staff cannot see analytics', 'staff', 'GET', '/api/analytics/overview', 403],
    ['staff cannot manage users', 'staff', 'GET', '/api/users', 403],
    ['staff cannot create instructors', 'staff', 'POST', '/api/instructors', 403],
  ];
  for (const [name, who, method, url, expected] of cases) {
    test(name, async (t) => {
      if (!requireTestDb(t)) return;
      const r = await api(method, url, { token: S[who].token, body: method === 'POST' ? {} : undefined });
      assert.equal(r.status, expected, JSON.stringify(r.body));
    });
  }

  test('learner sees only their own lessons and payments', async (t) => {
    if (!requireTestDb(t)) return;
    const lessons = await api('GET', '/api/lessons?pageSize=500', { token: S.learner.token });
    assert.equal(lessons.status, 200);
    assert.ok(lessons.body.data.length > 0);
    assert.ok(lessons.body.data.every((l) => l.learnerId === S.learner.user.learnerId));
    const payments = await api('GET', '/api/payments?pageSize=200', { token: S.learner.token });
    assert.ok(payments.body.data.every((p) => p.learnerId === S.learner.user.learnerId));

    const other = await db().query('SELECT id FROM bookings WHERE learner_id <> $1 LIMIT 1', [S.learner.user.learnerId]);
    assert.equal((await api('GET', `/api/lessons/${other.rows[0].id}`, { token: S.learner.token })).status, 404);
    const otherPay = await db().query('SELECT id FROM payments WHERE learner_id <> $1 LIMIT 1', [S.learner.user.learnerId]);
    assert.equal((await api('GET', `/api/payments/${otherPay.rows[0].id}`, { token: S.learner.token })).status, 404);
    assert.equal((await api('GET', `/api/payments/${otherPay.rows[0].id}/receipt`, { token: S.learner.token })).status, 404);
    const otherLearner = await db().query('SELECT id FROM learners WHERE id <> $1 LIMIT 1', [S.learner.user.learnerId]);
    assert.equal((await api('GET', `/api/learners/${otherLearner.rows[0].id}`, { token: S.learner.token })).status, 404);
  });

  test('instructor sees only own lessons and assigned learners, without finances', async (t) => {
    if (!requireTestDb(t)) return;
    const id = S.instructor.user.instructorId;
    const lessons = await api('GET', '/api/lessons?pageSize=500', { token: S.instructor.token });
    assert.ok(lessons.body.data.every((l) => l.instructorId === id));
    const learners = await api('GET', '/api/learners?pageSize=500', { token: S.instructor.token });
    assert.equal(learners.status, 200);
    assert.ok(learners.body.data.length > 0);
    assert.ok(learners.body.data.every((l) => l.balance === undefined && l.address === undefined));
    const foreign = await db().query('SELECT id FROM bookings WHERE instructor_id <> $1 LIMIT 1', [id]);
    assert.equal((await api('GET', `/api/lessons/${foreign.rows[0].id}`, { token: S.instructor.token })).status, 404);
    const otherInstructor = await db().query('SELECT id FROM instructors WHERE id <> $1 LIMIT 1', [id]);
    assert.equal((await api('GET', `/api/analytics/instructors/${otherInstructor.rows[0].id}`, { token: S.instructor.token })).status, 404);
    assert.equal((await api('GET', `/api/instructors/${otherInstructor.rows[0].id}`, { token: S.instructor.token })).status, 403);
  });

  test('instructor cannot complete another instructor\'s lesson', async (t) => {
    if (!requireTestDb(t)) return;
    const foreign = await db().query(
      "SELECT id FROM bookings WHERE instructor_id <> $1 AND status = 'SCHEDULED' AND start_at < LOCALTIMESTAMP LIMIT 1",
      [S.instructor.user.instructorId]
    );
    const r = await api('POST', `/api/lessons/${foreign.rows[0].id}/complete`, { token: S.instructor.token, body: {} });
    assert.equal(r.status, 403);
  });
});

describe('lesson scheduling rules', () => {
  let ctx;
  before(async () => {
    if (!enabled) return;
    // A learner with an active car enrollment, two LMV instructors and two cars.
    const learner = await db().query(
      `SELECT e.learner_id, e.id AS enrollment_id FROM enrollments e JOIN courses c ON c.id = e.course_id
        WHERE e.status = 'ACTIVE' AND c.vehicle_type = 'CAR'
          AND (SELECT COUNT(*) FROM bookings b WHERE b.enrollment_id = e.id AND b.status IN ('SCHEDULED','COMPLETED')) < e.total_lessons - 3
          AND (SELECT COUNT(*) FROM enrollments e2 WHERE e2.learner_id = e.learner_id) = 1
        LIMIT 2`
    );
    const instructors = await db().query(
      "SELECT i.id FROM instructors i WHERE i.status = 'ACTIVE' AND i.qualification LIKE '%LMV%' ORDER BY i.id LIMIT 2"
    );
    const cars = await db().query("SELECT id FROM vehicles WHERE vehicle_type = 'CAR' AND status = 'IN_SERVICE' ORDER BY id LIMIT 2");
    const bike = await db().query("SELECT id FROM vehicles WHERE vehicle_type = 'TWO_WHEELER' AND status = 'IN_SERVICE' LIMIT 1");
    ctx = {
      learnerA: learner.rows[0].learner_id,
      enrollmentA: learner.rows[0].enrollment_id,
      learnerB: learner.rows[1].learner_id,
      instructor1: instructors.rows[0].id,
      instructor2: instructors.rows[1].id,
      car1: cars.rows[0].id,
      car2: cars.rows[1].id,
      bike: bike.rows[0]?.id,
    };
  });

  test('schedules a valid lesson and rejects learner/instructor/vehicle overlaps', async (t) => {
    if (!requireTestDb(t)) return;
    const slot = await futureSlot(30, 10);
    const ok = await api('POST', '/api/lessons', {
      token: S.staff.token,
      body: { learnerId: ctx.learnerA, instructorId: ctx.instructor1, vehicleId: ctx.car1, ...slot, lessonType: 'PRACTICAL' },
    });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    assert.equal(ok.body.data.enrollmentId, ctx.enrollmentA);
    ctx.lessonId = ok.body.data.id;

    const overlapping = await futureSlot(30, 10, 30);
    const instructorClash = await api('POST', '/api/lessons', {
      token: S.staff.token,
      body: { learnerId: ctx.learnerB, instructorId: ctx.instructor1, vehicleId: ctx.car2, ...overlapping },
    });
    assert.equal(instructorClash.status, 409);
    assert.ok(instructorClash.body.details[0].resources.includes('instructor'));

    const vehicleClash = await api('POST', '/api/lessons', {
      token: S.staff.token,
      body: { learnerId: ctx.learnerB, instructorId: ctx.instructor2, vehicleId: ctx.car1, ...overlapping },
    });
    assert.equal(vehicleClash.status, 409);
    assert.ok(vehicleClash.body.details[0].resources.includes('vehicle'));

    const learnerClash = await api('POST', '/api/lessons', {
      token: S.staff.token,
      body: { learnerId: ctx.learnerA, instructorId: ctx.instructor2, vehicleId: ctx.car2, ...overlapping },
    });
    assert.equal(learnerClash.status, 409);
    assert.ok(learnerClash.body.details[0].resources.includes('learner'));

    const adjacent = await futureSlot(30, 11);
    const back2back = await api('POST', '/api/lessons', {
      token: S.staff.token,
      body: { learnerId: ctx.learnerB, instructorId: ctx.instructor1, vehicleId: ctx.car1, ...adjacent },
    });
    assert.equal(back2back.status, 201, 'touching (non-overlapping) slots are allowed');
  });

  test('concurrent double-booking attempts: exactly one succeeds', async (t) => {
    if (!requireTestDb(t)) return;
    const slot = await futureSlot(31, 14);
    const attempts = await Promise.all([ctx.learnerA, ctx.learnerB].map((learnerId, i) =>
      api('POST', '/api/lessons', {
        token: S.staff.token,
        body: { learnerId, instructorId: ctx.instructor2, vehicleId: i ? ctx.car2 : ctx.car1, ...slot },
      })));
    const statuses = attempts.map((a) => a.status).sort();
    assert.deepEqual(statuses, [201, 409]);
  });

  test('rejects past slots, wrong vehicle type and invalid durations', async (t) => {
    if (!requireTestDb(t)) return;
    const past = await futureSlot(-2, 10);
    assert.equal((await api('POST', '/api/lessons', {
      token: S.staff.token, body: { learnerId: ctx.learnerA, instructorId: ctx.instructor1, vehicleId: ctx.car1, ...past },
    })).status, 400);
    if (ctx.bike) {
      const slot = await futureSlot(32, 9);
      const r = await api('POST', '/api/lessons', {
        token: S.staff.token, body: { learnerId: ctx.learnerA, instructorId: ctx.instructor1, vehicleId: ctx.bike, ...slot },
      });
      assert.equal(r.status, 400);
    }
    const tooLong = await futureSlot(33, 8, 0, 300);
    assert.equal((await api('POST', '/api/lessons', {
      token: S.staff.token, body: { learnerId: ctx.learnerA, instructorId: ctx.instructor1, vehicleId: ctx.car1, ...tooLong },
    })).status, 400);
  });

  test('reschedule re-checks conflicts; cancel is final', async (t) => {
    if (!requireTestDb(t)) return;
    const newSlot = await futureSlot(34, 15);
    const moved = await api('PATCH', `/api/lessons/${ctx.lessonId}`, { token: S.admin.token, body: newSlot });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    assert.equal(moved.body.data.startAt.slice(0, 16), newSlot.startAt);

    const cancelled = await api('POST', `/api/lessons/${ctx.lessonId}/cancel`, { token: S.admin.token, body: { reason: 'Learner request' } });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.status, 'CANCELLED_EARLY');
    assert.equal((await api('POST', `/api/lessons/${ctx.lessonId}/cancel`, { token: S.admin.token, body: {} })).status, 409);
    assert.equal((await api('PATCH', `/api/lessons/${ctx.lessonId}`, { token: S.admin.token, body: newSlot })).status, 409);
  });

  test('future lessons cannot be completed; past ones update enrollment progress', async (t) => {
    if (!requireTestDb(t)) return;
    const slot = await futureSlot(35, 9);
    const future = await api('POST', '/api/lessons', {
      token: S.staff.token, body: { learnerId: ctx.learnerB, instructorId: ctx.instructor1, vehicleId: ctx.car1, ...slot },
    });
    assert.equal(future.status, 201);
    assert.equal((await api('POST', `/api/lessons/${future.body.data.id}/complete`, { token: S.admin.token, body: {} })).status, 400);

    const instructorId = S.instructor.user.instructorId;
    const past = await db().query(
      `SELECT b.id, b.enrollment_id, e.completed_lessons FROM bookings b JOIN enrollments e ON e.id = b.enrollment_id
        WHERE b.instructor_id = $1 AND b.status = 'SCHEDULED' AND b.start_at < LOCALTIMESTAMP
          AND e.completed_lessons < e.total_lessons LIMIT 1`,
      [instructorId]
    );
    assert.ok(past.rows[0], 'seed data should contain a past scheduled lesson');
    const done = await api('POST', `/api/lessons/${past.rows[0].id}/complete`, {
      token: S.instructor.token,
      body: { topics: 'Parallel parking', remarks: 'Good progress', progressNotes: 'Needs mirror checks', skillScores: { parking: 4, steering: 3 } },
    });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    assert.equal(done.body.data.status, 'COMPLETED');
    assert.equal(done.body.data.record.skillScores.parking, 4);
    const after = await db().query('SELECT completed_lessons FROM enrollments WHERE id = $1', [past.rows[0].enrollment_id]);
    assert.equal(after.rows[0].completed_lessons, past.rows[0].completed_lessons + 1);
    assert.equal((await api('POST', `/api/lessons/${past.rows[0].id}/complete`, { token: S.instructor.token, body: {} })).status, 409);

    const badSkill = await api('PUT', `/api/lessons/${past.rows[0].id}/record`, { token: S.instructor.token, body: { skillScores: { parking: 9 } } });
    assert.equal(badSkill.status, 400);
    ctx.completedLesson = past.rows[0].id;
  });

  test('learner can rate their own completed lesson exactly once', async (t) => {
    if (!requireTestDb(t)) return;
    const row = await db().query(
      `SELECT b.id, u.email FROM bookings b JOIN learners l ON l.id = b.learner_id JOIN users u ON u.id = l.user_id
        WHERE b.id = $1`,
      [ctx.completedLesson]
    );
    const s = await login(row.rows[0].email, row.rows[0].email === 'learner002@example.test' ? 'NewPass2026' : 'FirstGear@123');
    const first = await api('POST', `/api/lessons/${row.rows[0].id}/feedback`, { token: s.token, body: { rating: 5, comment: 'Very patient' } });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal((await api('POST', `/api/lessons/${row.rows[0].id}/feedback`, { token: s.token, body: { rating: 4 } })).status, 409);
    assert.equal((await api('POST', `/api/lessons/${row.rows[0].id}/feedback`, { token: S.learner.token, body: { rating: 1 } })).status, 404);
  });
});

describe('payments', () => {
  let enrollment;
  before(async () => {
    if (!enabled) return;
    const r = await db().query(
      `SELECT e.id, e.learner_id, e.agreed_price, u.email,
              e.agreed_price - COALESCE((SELECT SUM(amount) FROM payments p WHERE p.enrollment_id = e.id AND p.status = 'SUCCESS'), 0) AS balance
         FROM enrollments e JOIN learners l ON l.id = e.learner_id JOIN users u ON u.id = l.user_id
        WHERE e.agreed_price - COALESCE((SELECT SUM(amount) FROM payments p WHERE p.enrollment_id = e.id AND p.status = 'SUCCESS'), 0) >= 2000
          AND u.email <> 'learner002@example.test'
        ORDER BY e.id LIMIT 1`
    );
    enrollment = r.rows[0];
  });

  test('offline payment is recorded, duplicate submissions are idempotent and overpayment is blocked', async (t) => {
    if (!requireTestDb(t)) return;
    const body = { enrollmentId: enrollment.id, amount: 500, method: 'CASH', idempotencyKey: 'test-offline-0001' };
    const first = await api('POST', '/api/payments/offline', { token: S.staff.token, body });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal(first.body.data.status, 'SUCCESS');
    assert.match(first.body.data.transactionId, /^FG-TXN-/);
    assert.ok(first.body.data.receiptNumber);
    const again = await api('POST', '/api/payments/offline', { token: S.staff.token, body });
    assert.equal(again.status, 200);
    assert.equal(again.body.duplicate, true);
    assert.equal(again.body.data.id, first.body.data.id);

    const over = await api('POST', '/api/payments/offline', {
      token: S.staff.token,
      body: { enrollmentId: enrollment.id, amount: Number(enrollment.balance) + 1, method: 'UPI', idempotencyKey: 'test-offline-0002' },
    });
    assert.equal(over.status, 400);
    const badDecimals = await api('POST', '/api/payments/offline', {
      token: S.staff.token,
      body: { enrollmentId: enrollment.id, amount: 10.555, method: 'UPI', idempotencyKey: 'test-offline-0003' },
    });
    assert.equal(badDecimals.status, 400);
  });

  test('online sandbox flow: order -> simulated gateway -> server verification', async (t) => {
    if (!requireTestDb(t)) return;
    const learner = await login(enrollment.email);
    const cfg = await api('GET', '/api/payments/config', { token: learner.token });
    assert.equal(cfg.body.data.onlineProvider, 'DEV_SANDBOX');

    const order = await api('POST', '/api/payments/orders', {
      token: learner.token, body: { enrollmentId: enrollment.id, amount: 1000, method: 'UPI', idempotencyKey: 'test-online-0001' },
    });
    assert.equal(order.status, 201, JSON.stringify(order.body));
    const payment = order.body.data.payment;
    assert.equal(payment.status, 'PENDING');

    // The client cannot just claim success: a forged signature is rejected.
    const forged = await api('POST', '/api/payments/verify', {
      token: learner.token,
      body: { paymentId: payment.id, providerOrderId: order.body.data.checkout.orderId, providerPaymentId: 'devpay_fake', signature: 'a'.repeat(64) },
    });
    assert.equal(forged.status, 400);

    // Pending amount is reserved: a second order for the full remaining balance is refused.
    const remaining = Number(enrollment.balance) - 500;
    const second = await api('POST', '/api/payments/orders', {
      token: learner.token, body: { enrollmentId: enrollment.id, amount: remaining, method: 'CARD', idempotencyKey: 'test-online-0002' },
    });
    assert.equal(second.status, 400);

    const sim = await api('POST', `/api/payments/${payment.id}/dev-complete`, { token: learner.token, body: { outcome: 'success' } });
    assert.equal(sim.status, 200);
    const verified = await api('POST', '/api/payments/verify', {
      token: learner.token,
      body: { paymentId: payment.id, providerOrderId: sim.body.data.providerOrderId, providerPaymentId: sim.body.data.providerPaymentId, signature: sim.body.data.signature },
    });
    assert.equal(verified.status, 200, JSON.stringify(verified.body));
    assert.equal(verified.body.data.status, 'SUCCESS');
    const replay = await api('POST', '/api/payments/verify', {
      token: learner.token,
      body: { paymentId: payment.id, providerOrderId: sim.body.data.providerOrderId, providerPaymentId: sim.body.data.providerPaymentId, signature: sim.body.data.signature },
    });
    assert.equal(replay.status, 200);
    assert.match(replay.body.message, /already/i);

    const bal = await api('GET', '/api/payments/balances', { token: learner.token });
    const mine = bal.body.data.find((b) => b.enrollmentId === enrollment.id);
    assert.equal(mine.balance, Math.round((Number(enrollment.balance) - 1500) * 100) / 100);
    assert.equal(mine.paymentStatus, 'PARTIAL');

    const receipt = await api('GET', `/api/payments/${payment.id}/receipt`, { token: learner.token });
    assert.equal(receipt.status, 200);
    assert.equal(receipt.headers.get('content-type'), 'application/pdf');
    assert.equal(receipt.body.subarray(0, 5).toString(), '%PDF-');
    S.onlinePaymentId = payment.id;
  });

  test('cancelled checkout is marked failed and cannot be revived by the client', async (t) => {
    if (!requireTestDb(t)) return;
    const learner = await login(enrollment.email);
    const order = await api('POST', '/api/payments/orders', {
      token: learner.token, body: { enrollmentId: enrollment.id, amount: 100, idempotencyKey: 'test-online-0003' },
    });
    const id = order.body.data.payment.id;
    const cancelled = await api('POST', `/api/payments/${id}/cancel`, { token: learner.token, body: {} });
    assert.equal(cancelled.body.data.status, 'FAILED');
    assert.equal((await api('POST', `/api/payments/${id}/dev-complete`, { token: learner.token, body: { outcome: 'success' } })).status, 409);
  });

  test('refunds are admin-only and restore the balance', async (t) => {
    if (!requireTestDb(t)) return;
    assert.equal((await api('POST', `/api/payments/${S.onlinePaymentId}/refund`, { token: S.staff.token, body: { reason: 'Duplicate' } })).status, 403);
    const r = await api('POST', `/api/payments/${S.onlinePaymentId}/refund`, { token: S.admin.token, body: { reason: 'Course cancelled' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.status, 'REFUNDED');
    assert.equal((await api('POST', `/api/payments/${S.onlinePaymentId}/refund`, { token: S.admin.token, body: { reason: 'Again' } })).status, 409);
    const summary = await api('GET', '/api/payments/summary', { token: S.admin.token });
    assert.equal(summary.status, 200);
    assert.ok(summary.body.data.refunded >= 1000);
  });
});

describe('learner licence status', () => {
  test('office updates status; learner sees it; invalid values rejected', async (t) => {
    if (!requireTestDb(t)) return;
    const id = S.learner.user.learnerId;
    assert.equal((await api('PATCH', `/api/learners/${id}/licence-status`, { token: S.staff.token, body: { licenceStatus: 'PASSED' } })).status, 400);
    assert.equal((await api('PATCH', `/api/learners/${id}/licence-status`, { token: S.learner.token, body: { licenceStatus: 'APPROVED' } })).status, 403);
    const ok = await api('PATCH', `/api/learners/${id}/licence-status`, { token: S.staff.token, body: { licenceStatus: 'APPLIED' } });
    assert.equal(ok.status, 200);
    const me = await api('GET', '/api/learners/me', { token: S.learner.token });
    assert.equal(me.body.data.licenceStatus, 'APPLIED');
  });
});

describe('FirstGear Intelligence analytics', () => {
  test('admin overview uses database data and never ranks low-evidence instructors', async (t) => {
    if (!requireTestDb(t)) return;
    const r = await api('GET', '/api/analytics/overview?refresh=true', { token: S.admin.token });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const { leaderboard, school } = r.body.data;
    const count = await db().query('SELECT COUNT(*)::int AS n FROM instructors');
    assert.equal(leaderboard.length, count.rows[0].n);
    const lessons = await db().query("SELECT COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS n FROM bookings");
    assert.equal(school.lessons.completed, lessons.rows[0].n);
    for (const row of leaderboard) {
      if (row.rank !== null) assert.notEqual(row.dataConfidence, 'LOW DATA CONFIDENCE');
      if (row.performanceScore === null) assert.equal(row.rank, null);
      assert.ok(!('attendancePct' in row));
    }
  });

  test('instructor sees only their own analytics', async (t) => {
    if (!requireTestDb(t)) return;
    const r = await api('GET', '/api/analytics/me', { token: S.instructor.token });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.instructor.instructorId, S.instructor.user.instructorId);
    assert.ok(r.body.data.feedback.every((f) => f.learnerName === undefined), 'learner names hidden from instructors');
    assert.ok(!('leaderboard' in r.body.data));
  });

  test('CSV export is available to admins', async (t) => {
    if (!requireTestDb(t)) return;
    const r = await api('GET', '/api/analytics/export.csv', { token: S.admin.token });
    assert.equal(r.status, 200);
    assert.match(r.body.toString('utf8'), /Rank,Instructor,Score/);
  });
});

describe('leave requests', () => {
  test('instructor requests leave, admin sees affected lessons and decides; others cannot', async (t) => {
    if (!requireTestDb(t)) return;
    const { rows } = await db().query("SELECT to_char(CURRENT_DATE + 3, 'YYYY-MM-DD') AS a, to_char(CURRENT_DATE + 4, 'YYYY-MM-DD') AS b");
    const created = await api('POST', '/api/leave', { token: S.instructor.token, body: { fromDate: rows[0].a, toDate: rows[0].b, reason: 'Family function' } });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.data.kind, 'EMPLOYEE_LEAVE');
    const dup = await api('POST', '/api/leave', { token: S.instructor.token, body: { fromDate: rows[0].b, toDate: rows[0].b, reason: 'Overlap' } });
    assert.equal(dup.status, 409);
    const learnerView = await api('GET', '/api/leave', { token: S.learner.token });
    assert.ok(learnerView.body.data.every((r) => r.requesterUserId === S.learner.user.id));
    assert.equal((await api('PATCH', `/api/leave/${created.body.data.id}/decision`, { token: S.staff.token, body: { status: 'APPROVED' } })).status, 403);
    const decided = await api('PATCH', `/api/leave/${created.body.data.id}/decision`, { token: S.admin.token, body: { status: 'APPROVED', remarks: 'OK' } });
    assert.equal(decided.status, 200);
    assert.equal(decided.body.data.status, 'APPROVED');
    assert.equal((await api('POST', `/api/leave/${created.body.data.id}/cancel`, { token: S.instructor.token })).status, 409);
  });

  test('learner absence notices are learner-scoped and past dates are rejected', async (t) => {
    if (!requireTestDb(t)) return;
    const past = await api('POST', '/api/leave', { token: S.learner.token, body: { fromDate: '2020-01-01', toDate: '2020-01-02', reason: 'Old' } });
    assert.equal(past.status, 400);
    const { rows } = await db().query("SELECT to_char(CURRENT_DATE + 10, 'YYYY-MM-DD') AS a");
    const ok = await api('POST', '/api/leave', { token: S.learner.token, body: { fromDate: rows[0].a, toDate: rows[0].a, reason: 'Exam day' } });
    assert.equal(ok.body.data.kind, 'LEARNER_ABSENCE');
    const cancelled = await api('POST', `/api/leave/${ok.body.data.id}/cancel`, { token: S.learner.token });
    assert.equal(cancelled.body.data.status, 'CANCELLED');
    assert.equal((await api('POST', `/api/leave/${ok.body.data.id}/cancel`, { token: S.staff.token })).status, 404);
  });
});

describe('walkthrough state', () => {
  test('is stored per user', async (t) => {
    if (!requireTestDb(t)) return;
    const put = await api('PUT', '/api/me/walkthrough', { token: S.learner.token, body: { tourId: 'learner-main', state: 'completed' } });
    assert.equal(put.status, 200);
    const mine = await api('GET', '/api/me/walkthrough', { token: S.learner.token });
    assert.ok(mine.body.data.completed['learner-main']);
    const theirs = await api('GET', '/api/me/walkthrough', { token: S.staff.token });
    assert.equal(theirs.body.data.completed['learner-main'], undefined);
    await api('PUT', '/api/me/walkthrough', { token: S.learner.token, body: { tourId: 'all', state: 'reset' } });
    const reset = await api('GET', '/api/me/walkthrough', { token: S.learner.token });
    assert.deepEqual(reset.body.data.completed, {});
  });
});

describe('dashboards and misc', () => {
  test('each role gets its own dashboard', async (t) => {
    if (!requireTestDb(t)) return;
    for (const who of ['admin', 'staff', 'instructor', 'learner']) {
      const r = await api('GET', '/api/dashboard', { token: S[who].token });
      assert.equal(r.status, 200, `${who}: ${JSON.stringify(r.body)}`);
    }
  });

  test('unknown routes and malformed JSON return consistent errors', async (t) => {
    if (!requireTestDb(t)) return;
    const missing = await api('GET', '/api/nope', { token: S.admin.token });
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);
    const bad = await api('POST', '/api/auth/login', { body: '{bad json' });
    assert.equal(bad.status, 400);
  });

  test('course catalogue is public; vehicles are office-only', async (t) => {
    if (!requireTestDb(t)) return;
    assert.equal((await api('GET', '/api/courses')).status, 200);
    assert.equal((await api('GET', '/api/vehicles', { token: S.learner.token })).status, 403);
    assert.equal((await api('GET', '/api/vehicles', { token: S.staff.token })).status, 200);
  });
});

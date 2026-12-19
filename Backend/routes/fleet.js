// routes/fleet.js  (mounted at /api/vehicles)
//
// GET    /api/vehicles                         office: fleet list (+ in-use flag, next lesson, doc expiry)
// GET    /api/vehicles/:id
// POST   /api/vehicles                         admin
// PATCH  /api/vehicles/:id                     admin
// GET    /api/vehicles/maintenance/records     admin/staff: maintenance log
// POST   /api/vehicles/:id/maintenance         admin
// PATCH  /api/vehicles/maintenance/:recordId   admin
// GET    /api/vehicles/documents/all           admin/staff: all vehicle documents with validity
// POST   /api/vehicles/:id/documents           admin
// PATCH  /api/vehicles/documents/:docId        admin
// DELETE /api/vehicles/documents/:docId        admin

const express = require('express');
const { body, param, query: q } = require('express-validator');
const { query, withTransaction } = require('../config/db');
const { asyncHandler, validate, pagination, paged, notFound, conflict, badRequest } = require('../lib/http');
const { authenticate, authorize, ROLES } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.STAFF));
const adminOnly = authorize(ROLES.ADMIN);

const VEHICLE_SELECT = `
  SELECT v.*,
         EXISTS (SELECT 1 FROM bookings b WHERE b.vehicle_id = v.id AND b.status = 'SCHEDULED'
                   AND LOCALTIMESTAMP BETWEEN b.start_at AND b.end_at) AS in_use_now,
         (SELECT MIN(b.start_at) FROM bookings b WHERE b.vehicle_id = v.id AND b.status = 'SCHEDULED'
                   AND b.start_at >= LOCALTIMESTAMP) AS next_lesson_at,
         (SELECT COUNT(*) FROM bookings b WHERE b.vehicle_id = v.id AND b.status = 'SCHEDULED'
                   AND b.start_at >= LOCALTIMESTAMP)::int AS upcoming_lessons,
         (SELECT MAX(COALESCE(m.completed_date, m.service_date)) FROM maintenance m
                   WHERE m.vehicle_id = v.id AND m.status = 'COMPLETED') AS last_service_date,
         (SELECT MIN(m.next_service_date) FROM maintenance m WHERE m.vehicle_id = v.id AND m.next_service_date >= CURRENT_DATE) AS next_service_date,
         (SELECT MIN(d.expiry_date) FROM vehicle_documents d WHERE d.vehicle_id = v.id AND d.expiry_date IS NOT NULL) AS earliest_document_expiry
    FROM vehicles v`;

const shapeVehicle = (v) => ({
  id: v.id,
  registrationNumber: v.registration_number,
  vehicleType: v.vehicle_type,
  model: v.model,
  manufacturer: v.manufacturer,
  manufacturingYear: v.manufacturing_year,
  fuelType: v.fuel_type,
  transmission: v.transmission,
  purchaseDate: v.purchase_date,
  odometerReading: v.odometer_reading,
  status: v.status,
  insuranceProvider: v.insurance_provider,
  insuranceExpiry: v.insurance_expiry,
  notes: v.notes,
  inUseNow: v.in_use_now,
  nextLessonAt: v.next_lesson_at,
  upcomingLessons: v.upcoming_lessons,
  lastServiceDate: v.last_service_date,
  nextServiceDate: v.next_service_date,
  earliestDocumentExpiry: v.earliest_document_expiry,
});

router.get(
  '/',
  q('status').optional().isIn(['IN_SERVICE', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED']),
  q('vehicleType').optional().isIn(['CAR', 'TWO_WHEELER']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.status) {
      params.push(req.query.status);
      where.push(`v.status = $${params.length}`);
    }
    if (req.query.vehicleType) {
      params.push(req.query.vehicleType);
      where.push(`v.vehicle_type = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(v.registration_number ILIKE $${params.length} OR v.model ILIKE $${params.length} OR v.manufacturer ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 100, maxSize: 500 });
    const [list, count] = await Promise.all([
      query(`${VEHICLE_SELECT} ${whereSql} ORDER BY v.registration_number LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
      query(`SELECT COUNT(*)::int AS total FROM vehicles v ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map(shapeVehicle), count.rows[0].total, pg) });
  })
);

// --- maintenance ------------------------------------------------------------
const MAINT_TYPES = ['PERIODIC_SERVICE', 'OIL_CHANGE', 'BRAKE_REPAIR', 'TYRE_REPLACEMENT', 'ENGINE_REPAIR', 'GENERAL_REPAIR', 'OTHER'];
const shapeMaint = (m) => ({
  id: m.id,
  vehicleId: m.vehicle_id,
  registrationNumber: m.registration_number,
  vehicleModel: m.model,
  maintenanceType: m.maintenance_type,
  description: m.description,
  cost: m.cost,
  serviceDate: m.service_date,
  expectedCompletionDate: m.expected_completion_date,
  completedDate: m.completed_date,
  serviceProvider: m.service_provider,
  odometerReading: m.odometer_reading,
  nextServiceDate: m.next_service_date,
  status: m.status,
  remarks: m.remarks,
});

router.get(
  '/maintenance/records',
  q('vehicleId').optional().isUUID(),
  q('status').optional().isIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.vehicleId) {
      params.push(req.query.vehicleId);
      where.push(`m.vehicle_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(req.query.status);
      where.push(`m.status = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(v.registration_number ILIKE $${params.length} OR m.description ILIKE $${params.length} OR m.service_provider ILIKE $${params.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const pg = pagination(req, { defaultSize: 50, maxSize: 500 });
    const [list, count, totals] = await Promise.all([
      query(
        `SELECT m.*, v.registration_number, v.model FROM maintenance m JOIN vehicles v ON v.id = m.vehicle_id
         ${whereSql} ORDER BY m.service_date DESC, m.id LIMIT ${pg.limit} OFFSET ${pg.offset}`,
        params
      ),
      query(`SELECT COUNT(*)::int AS total FROM maintenance m JOIN vehicles v ON v.id = m.vehicle_id ${whereSql}`, params),
      query(`SELECT COALESCE(SUM(m.cost) FILTER (WHERE m.status = 'COMPLETED'), 0) AS completed_cost,
                    COUNT(*) FILTER (WHERE m.status IN ('SCHEDULED', 'IN_PROGRESS'))::int AS open_jobs
               FROM maintenance m JOIN vehicles v ON v.id = m.vehicle_id ${whereSql}`, params),
    ]);
    res.json({ success: true, ...paged(list.rows.map(shapeMaint), count.rows[0].total, pg), totals: {
      completedCost: totals.rows[0].completed_cost, openJobs: totals.rows[0].open_jobs,
    } });
  })
);

const maintRules = (optional) => {
  const o = (c) => (optional ? c.optional() : c);
  return [
    o(body('maintenanceType')).isIn(MAINT_TYPES),
    o(body('description')).trim().isLength({ min: 3, max: 500 }).withMessage('Describe the work (3-500 characters).'),
    o(body('cost')).isFloat({ min: 0, max: 10000000 }).withMessage('Cost must be zero or more.'),
    o(body('serviceDate')).isISO8601().withMessage('Service date is required.'),
    body('expectedCompletionDate').optional({ values: 'falsy' }).isISO8601(),
    body('completedDate').optional({ values: 'falsy' }).isISO8601(),
    body('nextServiceDate').optional({ values: 'falsy' }).isISO8601(),
    body('serviceProvider').optional({ values: 'null' }).isString().isLength({ max: 150 }),
    body('odometerReading').optional({ values: 'null' }).isInt({ min: 0 }),
    body('status').optional().isIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
    body('remarks').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
  ];
};

/** Puts a vehicle into MAINTENANCE while it has open jobs and back IN_SERVICE afterwards. */
async function syncVehicleMaintenanceStatus(client, vehicleId) {
  const open = await client.query(
    "SELECT COUNT(*)::int AS n FROM maintenance WHERE vehicle_id = $1 AND status = 'IN_PROGRESS'",
    [vehicleId]
  );
  if (open.rows[0].n > 0) {
    await client.query("UPDATE vehicles SET status = 'MAINTENANCE', updated_at = NOW() WHERE id = $1 AND status = 'IN_SERVICE'", [vehicleId]);
  } else {
    await client.query("UPDATE vehicles SET status = 'IN_SERVICE', updated_at = NOW() WHERE id = $1 AND status = 'MAINTENANCE'", [vehicleId]);
  }
}

router.patch(
  '/maintenance/:recordId',
  adminOnly,
  param('recordId').isUUID(),
  maintRules(true),
  validate,
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE maintenance SET maintenance_type = COALESCE($1, maintenance_type), description = COALESCE($2, description),
                cost = COALESCE($3, cost), service_date = COALESCE($4, service_date),
                expected_completion_date = COALESCE($5, expected_completion_date),
                completed_date = CASE WHEN $10 = 'COMPLETED' THEN COALESCE($6, completed_date, CURRENT_DATE) ELSE COALESCE($6, completed_date) END,
                next_service_date = COALESCE($7, next_service_date), service_provider = COALESCE($8, service_provider),
                odometer_reading = COALESCE($9, odometer_reading), status = COALESCE($10, status),
                remarks = COALESCE($11, remarks), updated_at = NOW()
          WHERE id = $12 RETURNING *`,
        [b.maintenanceType ?? null, b.description ?? null, b.cost ?? null, b.serviceDate ?? null, b.expectedCompletionDate || null,
          b.completedDate || null, b.nextServiceDate || null, b.serviceProvider ?? null, b.odometerReading ?? null, b.status ?? null,
          b.remarks ?? null, req.params.recordId]
      );
      if (!rows[0]) throw notFound('Maintenance record not found.');
      await syncVehicleMaintenanceStatus(client, rows[0].vehicle_id);
      if (b.odometerReading) {
        await client.query('UPDATE vehicles SET odometer_reading = GREATEST(COALESCE(odometer_reading, 0), $1) WHERE id = $2', [b.odometerReading, rows[0].vehicle_id]);
      }
      return rows[0];
    });
    res.json({ success: true, data: shapeMaint(row) });
  })
);

// --- documents --------------------------------------------------------------
const DOC_TYPES = ['INSURANCE', 'REGISTRATION', 'PUC', 'FITNESS', 'PERMIT', 'OTHER'];
const shapeDoc = (d) => ({
  id: d.id,
  vehicleId: d.vehicle_id,
  registrationNumber: d.registration_number,
  vehicleModel: d.model,
  documentType: d.document_type,
  documentNumber: d.document_number,
  issueDate: d.issue_date,
  expiryDate: d.expiry_date,
  notes: d.notes,
  validity: d.validity,
  daysToExpiry: d.days_to_expiry,
});
const DOC_SELECT = `
  SELECT d.*, v.registration_number, v.model,
         (d.expiry_date - CURRENT_DATE) AS days_to_expiry,
         CASE WHEN d.expiry_date IS NULL THEN 'NO_EXPIRY'
              WHEN d.expiry_date < CURRENT_DATE THEN 'EXPIRED'
              WHEN d.expiry_date <= CURRENT_DATE + 30 THEN 'EXPIRING_SOON'
              ELSE 'VALID' END AS validity
    FROM vehicle_documents d JOIN vehicles v ON v.id = d.vehicle_id`;

router.get(
  '/documents/all',
  q('vehicleId').optional().isUUID(),
  q('validity').optional().isIn(['VALID', 'EXPIRING_SOON', 'EXPIRED', 'NO_EXPIRY']),
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.vehicleId) {
      params.push(req.query.vehicleId);
      where.push(`d.vehicle_id = $${params.length}`);
    }
    if (req.query.search) {
      params.push(`%${String(req.query.search).slice(0, 100)}%`);
      where.push(`(v.registration_number ILIKE $${params.length} OR d.document_number ILIKE $${params.length})`);
    }
    let sql = `${DOC_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
    if (req.query.validity) {
      params.push(req.query.validity);
      sql = `SELECT * FROM (${sql}) x WHERE x.validity = $${params.length}`;
    }
    const { rows } = await query(`${sql} ORDER BY expiry_date NULLS LAST`, params);
    res.json({ success: true, data: rows.map(shapeDoc) });
  })
);

const docRules = (optional) => {
  const o = (c) => (optional ? c.optional() : c);
  return [
    o(body('documentType')).isIn(DOC_TYPES),
    o(body('documentNumber')).trim().isLength({ min: 2, max: 100 }).withMessage('Document number is required.'),
    body('issueDate').optional({ values: 'falsy' }).isISO8601(),
    body('expiryDate').optional({ values: 'falsy' }).isISO8601(),
    body('notes').optional({ values: 'null' }).isString().isLength({ max: 500 }),
  ];
};

async function syncInsuranceExpiry(client, vehicleId) {
  // Keep vehicles.insurance_expiry (NOT NULL, used across the app) aligned with the latest insurance document.
  await client.query(
    `UPDATE vehicles v SET insurance_expiry = d.expiry_date, updated_at = NOW()
       FROM (SELECT MAX(expiry_date) AS expiry_date FROM vehicle_documents
              WHERE vehicle_id = $1 AND document_type = 'INSURANCE' AND expiry_date IS NOT NULL) d
      WHERE v.id = $1 AND d.expiry_date IS NOT NULL`,
    [vehicleId]
  );
}

router.patch(
  '/documents/:docId',
  adminOnly,
  param('docId').isUUID(),
  docRules(true),
  validate,
  asyncHandler(async (req, res) => {
    const id = await withTransaction(async (client) => {
      const b = req.body;
      if (b.issueDate && b.expiryDate && b.expiryDate < b.issueDate) throw badRequest('Expiry date must be after the issue date.');
      const { rows } = await client.query(
        `UPDATE vehicle_documents SET document_type = COALESCE($1, document_type), document_number = COALESCE($2, document_number),
                issue_date = COALESCE($3, issue_date), expiry_date = COALESCE($4, expiry_date), notes = COALESCE($5, notes), updated_at = NOW()
          WHERE id = $6 RETURNING id, vehicle_id`,
        [b.documentType ?? null, b.documentNumber?.trim() ?? null, b.issueDate || null, b.expiryDate || null, b.notes ?? null, req.params.docId]
      );
      if (!rows[0]) throw notFound('Document not found.');
      await syncInsuranceExpiry(client, rows[0].vehicle_id);
      return rows[0].id;
    });
    const { rows } = await query(`${DOC_SELECT} WHERE d.id = $1`, [id]);
    res.json({ success: true, data: shapeDoc(rows[0]) });
  })
);

router.delete(
  '/documents/:docId',
  adminOnly,
  param('docId').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const r = await query('DELETE FROM vehicle_documents WHERE id = $1', [req.params.docId]);
    if (!r.rowCount) throw notFound('Document not found.');
    res.json({ success: true, message: 'Document removed.' });
  })
);

// --- vehicles (parameterised routes last) ------------------------------------
const vehicleRules = (optional) => {
  const o = (c) => (optional ? c.optional() : c);
  return [
    o(body('registrationNumber')).trim().isLength({ min: 4, max: 20 }).withMessage('Registration number is required.'),
    o(body('vehicleType')).isIn(['CAR', 'TWO_WHEELER']),
    o(body('model')).trim().isLength({ min: 1, max: 100 }).withMessage('Model is required.'),
    o(body('insuranceExpiry')).isISO8601().withMessage('Insurance expiry date is required.'),
    body('status').optional().isIn(['IN_SERVICE', 'MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED']),
    body('manufacturer').optional({ values: 'null' }).isString().isLength({ max: 100 }),
    body('manufacturingYear').optional({ values: 'null' }).isInt({ min: 1980, max: 2100 }),
    body('fuelType').optional({ values: 'null' }).isIn(['PETROL', 'DIESEL', 'ELECTRIC', 'CNG', 'HYBRID']),
    body('transmission').optional({ values: 'null' }).isIn(['MANUAL', 'AUTOMATIC']),
    body('purchaseDate').optional({ values: 'falsy' }).isISO8601(),
    body('odometerReading').optional({ values: 'null' }).isInt({ min: 0 }),
    body('insuranceProvider').optional({ values: 'null' }).isString().isLength({ max: 100 }),
    body('notes').optional({ values: 'null' }).isString().isLength({ max: 1000 }),
  ];
};

router.get(
  '/:id',
  param('id').isUUID(),
  validate,
  asyncHandler(async (req, res) => {
    const { rows } = await query(`${VEHICLE_SELECT} WHERE v.id = $1`, [req.params.id]);
    if (!rows[0]) throw notFound('Vehicle not found.');
    res.json({ success: true, data: shapeVehicle(rows[0]) });
  })
);

router.post(
  '/',
  adminOnly,
  vehicleRules(false),
  validate,
  asyncHandler(async (req, res) => {
    const b = req.body;
    const id = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO vehicles (registration_number, vehicle_type, model, status, insurance_expiry, manufacturer, manufacturing_year,
                               fuel_type, transmission, purchase_date, odometer_reading, insurance_provider, notes)
         VALUES (UPPER($1), $2, $3, COALESCE($4, 'IN_SERVICE'), $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
        [b.registrationNumber.trim().replace(/\s+/g, ' '), b.vehicleType, b.model.trim(), b.status ?? null, b.insuranceExpiry,
          b.manufacturer ?? null, b.manufacturingYear ?? null, b.fuelType ?? null, b.transmission ?? null, b.purchaseDate || null,
          b.odometerReading ?? null, b.insuranceProvider ?? null, b.notes ?? null]
      );
      await client.query(
        `INSERT INTO vehicle_documents (vehicle_id, document_type, document_number, expiry_date)
         VALUES ($1, 'INSURANCE', 'INS-' || UPPER($2), $3) ON CONFLICT DO NOTHING`,
        [rows[0].id, b.registrationNumber.trim(), b.insuranceExpiry]
      );
      return rows[0].id;
    });
    const { rows } = await query(`${VEHICLE_SELECT} WHERE v.id = $1`, [id]);
    res.status(201).json({ success: true, data: shapeVehicle(rows[0]) });
  })
);

router.patch(
  '/:id',
  adminOnly,
  param('id').isUUID(),
  vehicleRules(true),
  validate,
  asyncHandler(async (req, res) => {
    const b = req.body;
    await withTransaction(async (client) => {
      const cur = await client.query('SELECT * FROM vehicles WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!cur.rows[0]) throw notFound('Vehicle not found.');
      if (b.status && ['OUT_OF_SERVICE', 'RETIRED'].includes(b.status)) {
        const upcoming = await client.query(
          "SELECT COUNT(*)::int AS n FROM bookings WHERE vehicle_id = $1 AND status = 'SCHEDULED' AND start_at >= LOCALTIMESTAMP",
          [req.params.id]
        );
        if (upcoming.rows[0].n > 0) {
          throw conflict(`Reassign or cancel the ${upcoming.rows[0].n} upcoming lesson(s) using this vehicle first.`);
        }
      }
      if (b.vehicleType && b.vehicleType !== cur.rows[0].vehicle_type) {
        const used = await client.query('SELECT 1 FROM bookings WHERE vehicle_id = $1 LIMIT 1', [req.params.id]);
        if (used.rowCount) throw conflict('Vehicle type cannot change once the vehicle has lessons.');
      }
      await client.query(
        `UPDATE vehicles SET registration_number = COALESCE(UPPER($1), registration_number), vehicle_type = COALESCE($2, vehicle_type),
                model = COALESCE($3, model), status = COALESCE($4, status), insurance_expiry = COALESCE($5, insurance_expiry),
                manufacturer = COALESCE($6, manufacturer), manufacturing_year = COALESCE($7, manufacturing_year),
                fuel_type = COALESCE($8, fuel_type), transmission = COALESCE($9, transmission),
                purchase_date = COALESCE($10, purchase_date), odometer_reading = COALESCE($11, odometer_reading),
                insurance_provider = COALESCE($12, insurance_provider), notes = COALESCE($13, notes), updated_at = NOW()
          WHERE id = $14`,
        [b.registrationNumber?.trim() ?? null, b.vehicleType ?? null, b.model?.trim() ?? null, b.status ?? null, b.insuranceExpiry || null,
          b.manufacturer ?? null, b.manufacturingYear ?? null, b.fuelType ?? null, b.transmission ?? null, b.purchaseDate || null,
          b.odometerReading ?? null, b.insuranceProvider ?? null, b.notes ?? null, req.params.id]
      );
    });
    const { rows } = await query(`${VEHICLE_SELECT} WHERE v.id = $1`, [req.params.id]);
    res.json({ success: true, data: shapeVehicle(rows[0]) });
  })
);

router.post(
  '/:id/maintenance',
  adminOnly,
  param('id').isUUID(),
  maintRules(false),
  validate,
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await withTransaction(async (client) => {
      const v = await client.query('SELECT id FROM vehicles WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!v.rows[0]) throw notFound('Vehicle not found.');
      const status = b.status || 'SCHEDULED';
      const { rows } = await client.query(
        `INSERT INTO maintenance (vehicle_id, maintenance_type, description, cost, service_date, expected_completion_date,
                                  completed_date, next_service_date, service_provider, odometer_reading, status, remarks)
         VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $11 = 'COMPLETED' THEN COALESCE($7::date, CURRENT_DATE) ELSE $7::date END,
                 $8, $9, $10, $11, $12) RETURNING *`,
        [req.params.id, b.maintenanceType, b.description.trim(), b.cost, b.serviceDate, b.expectedCompletionDate || null,
          b.completedDate || null, b.nextServiceDate || null, b.serviceProvider ?? null, b.odometerReading ?? null, status, b.remarks ?? null]
      );
      await syncVehicleMaintenanceStatus(client, req.params.id);
      return rows[0];
    });
    res.status(201).json({ success: true, data: shapeMaint(row) });
  })
);

router.post(
  '/:id/documents',
  adminOnly,
  param('id').isUUID(),
  docRules(false),
  validate,
  asyncHandler(async (req, res) => {
    const b = req.body;
    if (b.issueDate && b.expiryDate && b.expiryDate < b.issueDate) throw badRequest('Expiry date must be after the issue date.');
    const id = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO vehicle_documents (vehicle_id, document_type, document_number, issue_date, expiry_date, notes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [req.params.id, b.documentType, b.documentNumber.trim(), b.issueDate || null, b.expiryDate || null, b.notes ?? null]
      );
      await syncInsuranceExpiry(client, req.params.id);
      return rows[0].id;
    });
    const { rows } = await query(`${DOC_SELECT} WHERE d.id = $1`, [id]);
    res.status(201).json({ success: true, data: shapeDoc(rows[0]) });
  })
);

module.exports = router;

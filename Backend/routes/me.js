// routes/me.js — per-user preferences.
// GET /api/me/walkthrough        { completed: { [tourId]: isoDate }, dismissed: { [tourId]: isoDate } }
// PUT /api/me/walkthrough        { tourId, state: 'completed' | 'dismissed' | 'reset' }  (tourId 'all' resets every tour)

const express = require('express');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { asyncHandler, validate } = require('../lib/http');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get(
  '/walkthrough',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT walkthrough_state FROM users WHERE id = $1', [req.user.id]);
    res.json({ success: true, data: { completed: {}, dismissed: {}, ...(rows[0]?.walkthrough_state || {}) } });
  })
);

router.put(
  '/walkthrough',
  body('tourId').isString().matches(/^[a-z0-9:_-]{1,60}$/i),
  body('state').isIn(['completed', 'dismissed', 'reset']),
  validate,
  asyncHandler(async (req, res) => {
    const { tourId, state } = req.body;
    const { rows } = await query('SELECT walkthrough_state FROM users WHERE id = $1', [req.user.id]);
    const current = { completed: {}, dismissed: {}, ...(rows[0]?.walkthrough_state || {}) };
    if (state === 'reset') {
      if (tourId === 'all') {
        current.completed = {};
        current.dismissed = {};
      } else {
        delete current.completed[tourId];
        delete current.dismissed[tourId];
      }
    } else {
      current[state][tourId] = new Date().toISOString();
    }
    await query('UPDATE users SET walkthrough_state = $1 WHERE id = $2', [JSON.stringify(current), req.user.id]);
    res.json({ success: true, data: current });
  })
);

module.exports = router;

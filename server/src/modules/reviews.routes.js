'use strict';

const express = require('express');
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');

const router = express.Router();

// Public: approved reviews (optionally for a food).
router.get('/', asyncHandler(async (req, res) => {
  const where = ['r.is_approved = 1'];
  const params = [];
  if (req.query.food_id || req.query.foodId) { where.push('r.food_id = ?'); params.push(Number(req.query.food_id || req.query.foodId)); }
  const rows = await db.query(
    `SELECT r.*, u.name AS user_name FROM reviews r LEFT JOIN users u ON u.id=r.user_id
     WHERE ${where.join(' AND ')} ORDER BY r.id DESC LIMIT 50`,
    params,
  );
  return sendSuccess(res, rows);
}));

// Admin: manage reviews
router.get('/all', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT r.*, u.name AS user_name FROM reviews r LEFT JOIN users u ON u.id=r.user_id ORDER BY r.id DESC LIMIT 200');
  return sendSuccess(res, rows);
}));

router.post('/:id/approve', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  await db.query('UPDATE reviews SET is_approved = ? WHERE id = ?', [req.body?.approved === false ? 0 : 1, Number(req.params.id)]);
  return sendSuccess(res, null, 'Review updated');
}));

router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  await db.query('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);
  return sendSuccess(res, null, 'Review deleted');
}));

module.exports = router;

'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { authenticate, optionalAuthenticate } = require('../middleware/auth');
const { requireAdmin, requireAdminOrStaff } = require('../middleware/rbac');
const paymentService = require('../services/paymentService');
const { ROLES, CURRENCY } = require('../config/constants');

const router = express.Router();

// Public: which payment methods are available. LKR only.
router.get('/methods', asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    currency: CURRENCY,
    methods: [
      { id: 'Cash on Delivery', name: 'Cash on Delivery', enabled: true },
    ],
    provider: 'Cash on Delivery',
    note: 'Cash on Delivery only. Pay the rider in cash when your food arrives.',
  });
}));

// PayHere async notify (server-to-server). No auth (signature verified).
router.post('/payhere/notify', asyncHandler(async (req, res) => {
  const result = await paymentService.handlePayHereNotify(req.body || {});
  // PayHere expects HTTP 200 on receipt.
  return res.status(200).json({ success: true, ...result });
}));

// Sandbox confirmation (development only). Customer-owned order or admin.
router.post('/:orderId/sandbox-confirm', optionalAuthenticate, asyncHandler(async (req, res) => {
  const orderId = Number(req.params.orderId);
  const rows = await db.query('SELECT user_id FROM orders WHERE id = ? LIMIT 1', [orderId]);
  if (!rows[0]) throw ApiError.notFound('Order not found.');
  const isAdmin = req.user && [ROLES.ADMIN, ROLES.STAFF].includes(req.user.role);
  const isOwner = req.user && String(rows[0].user_id) === String(req.user.id);
  // allow guest orders (user_id null) to be confirmed by whoever has the id in sandbox
  const isGuestOrder = rows[0].user_id == null;
  if (process.env.PAYMENT_PROVIDER !== 'sandbox' && !isAdmin) throw ApiError.forbidden('Sandbox payments disabled.');
  if (!isAdmin && !isOwner && !isGuestOrder) throw ApiError.forbidden();
  const order = await paymentService.sandboxConfirm(orderId, req.user);
  return sendSuccess(res, order, 'Sandbox payment confirmed');
}));

// Admin: list payments
router.get('/', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const offset = (page - 1) * limit;
  const where = [];
  const params = [];
  if (req.query.status) { where.push('p.status = ?'); params.push(req.query.status); }
  if (req.query.method || req.query.payment_method) { where.push('p.payment_method = ?'); params.push(req.query.method || req.query.payment_method); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await db.query(`SELECT COUNT(*) AS total FROM payments p ${whereSql}`, params);
  const rows = await db.query(
    `SELECT p.*, o.order_number, o.customer_name, o.customer_phone FROM payments p
     LEFT JOIN orders o ON o.id = p.order_id ${whereSql} ORDER BY p.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return sendSuccess(res, rows, 'Payments', 200, { total: count[0].total, page, limit });
}));

// Admin: payment summary
router.get('/summary', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT
       COALESCE(SUM(CASE WHEN status='Paid' THEN amount ELSE 0 END),0) AS total_paid,
       COALESCE(SUM(CASE WHEN status='Pending' THEN amount ELSE 0 END),0) AS total_pending,
       COALESCE(SUM(CASE WHEN status='Failed' THEN amount ELSE 0 END),0) AS total_failed,
       COALESCE(SUM(CASE WHEN status='Refunded' THEN amount ELSE 0 END),0) AS total_refunded,
       COUNT(*) AS total_payments
     FROM payments`,
  );
  const byMethod = await db.query('SELECT payment_method, COUNT(*) AS count, COALESCE(SUM(amount),0) AS amount FROM payments GROUP BY payment_method');
  return sendSuccess(res, { summary: rows[0], byMethod, currency: CURRENCY });
}));

module.exports = router;

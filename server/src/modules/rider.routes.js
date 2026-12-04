'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { authenticate } = require('../middleware/auth');
const { requireRider } = require('../middleware/rbac');
const { riderAccept, riderUpdateStatus, getOrderById } = require('../services/orderService');
const { ORDER_STATUS } = require('../config/constants');

const router = express.Router();
router.use(authenticate, requireRider);

async function riderProfile(userId) {
  const rows = await db.query('SELECT * FROM delivery_riders WHERE user_id = ? LIMIT 1', [userId]);
  if (!rows[0]) throw ApiError.forbidden('No rider profile found.');
  return rows[0];
}

async function assignedOrderIds(riderId) {
  const rows = await db.query('SELECT order_id FROM delivery_assignments WHERE rider_id = ?', [riderId]);
  return rows.map((r) => r.order_id);
}

// Profile
router.get('/me', asyncHandler(async (req, res) => {
  const rider = await riderProfile(req.user.id);
  return sendSuccess(res, { user: { id: req.user.id, name: req.user.name, phone: req.user.phone, email: req.user.email }, rider });
}));

// Assigned (active) orders — only orders assigned to THIS rider.
router.get('/orders', asyncHandler(async (req, res) => {
  const rider = await riderProfile(req.user.id);
  const rows = await db.query(
    `SELECT o.*, a.status AS assignment_status, a.id AS assignment_id
     FROM delivery_assignments a JOIN orders o ON o.id = a.order_id
     WHERE a.rider_id = ? AND o.status NOT IN ('Delivered','Cancelled')
     ORDER BY a.assigned_at DESC`,
    [rider.id],
  );
  for (const o of rows) o.items = await db.query('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
  return sendSuccess(res, rows);
}));

// Delivery history
router.get('/history', asyncHandler(async (req, res) => {
  const rider = await riderProfile(req.user.id);
  const rows = await db.query(
    `SELECT o.*, a.status AS assignment_status, a.assigned_at, a.accepted_at, a.delivered_at
     FROM delivery_assignments a JOIN orders o ON o.id = a.order_id
     WHERE a.rider_id = ? AND (o.status IN ('Delivered','Cancelled') OR a.status='Delivered')
     ORDER BY a.id DESC LIMIT 100`,
    [rider.id],
  );
  return sendSuccess(res, rows);
}));

// Single assigned order (ownership enforced)
router.get('/orders/:id', asyncHandler(async (req, res) => {
  const rider = await riderProfile(req.user.id);
  const orderId = Number(req.params.id);
  const check = await db.query('SELECT id FROM delivery_assignments WHERE order_id = ? AND rider_id = ? LIMIT 1', [orderId, rider.id]);
  if (!check[0]) throw ApiError.forbidden('This order is not assigned to you.');
  const order = await getOrderById(orderId);
  order.items = order.items || [];
  return sendSuccess(res, order);
}));

// Accept delivery
router.post('/orders/:id/accept', asyncHandler(async (req, res) => {
  const order = await riderAccept(Number(req.params.id), req.user.id);
  return sendSuccess(res, order, 'Delivery accepted');
}));

// Update status (only Out for Delivery / Delivered for assigned orders)
router.patch('/orders/:id/status', asyncHandler(async (req, res) => {
  const status = req.body?.status;
  const order = await riderUpdateStatus(Number(req.params.id), req.user.id, status, req.body?.note || null);
  return sendSuccess(res, order, 'Status updated');
}));

// Mark delivered
router.post('/orders/:id/delivered', asyncHandler(async (req, res) => {
  const order = await riderUpdateStatus(Number(req.params.id), req.user.id, ORDER_STATUS.DELIVERED, req.body?.note || null);
  return sendSuccess(res, order, 'Marked delivered');
}));

// Availability toggle
router.patch('/availability', asyncHandler(async (req, res) => {
  const rider = await riderProfile(req.user.id);
  const isAvailable = req.body?.is_available ?? req.body?.isAvailable;
  await db.query('UPDATE delivery_riders SET is_available = ? WHERE id = ?', [isAvailable ? 1 : 0, rider.id]);
  return sendSuccess(res, null, 'Availability updated');
}));

module.exports = router;

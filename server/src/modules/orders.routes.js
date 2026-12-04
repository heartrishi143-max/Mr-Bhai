'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated, sendPaginated } = require('../utils/http');
const { optionalAuthenticate, authenticate } = require('../middleware/auth');
const { orderLimiter } = require('../middleware/rateLimiter');
const { createOrder, getOrderById, changeOrderStatus } = require('../services/orderService');
const { ORDER_STATUS, ROLES } = require('../config/constants');
const { renderInvoiceHtml } = require('../services/invoiceService');

const router = express.Router();

// --------------------------------------------------------------------------
// Place order (customer or guest). All validation re-done server-side.
// --------------------------------------------------------------------------
router.post('/', optionalAuthenticate, orderLimiter, asyncHandler(async (req, res) => {
  const userId = req.user?.id || null;
  const result = await createOrder(userId, req.body || {}, { ip: req.ip, userAgent: req.headers['user-agent'] });
  return sendCreated(res, result, 'Order placed successfully');
}));

// --------------------------------------------------------------------------
// My orders (authenticated customer)
// --------------------------------------------------------------------------
router.get('/my', authenticate, asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  const countRows = await db.query('SELECT COUNT(*) AS total FROM orders WHERE user_id = ?', [req.user.id]);
  const orders = await db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?', [req.user.id, limit, offset]);
  // attach items
  for (const o of orders) {
    o.items = await db.query('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
  }
  return sendPaginated(res, orders, { page, limit, total: countRows[0].total, totalPages: Math.ceil(countRows[0].total / limit) || 1 });
}));

// --------------------------------------------------------------------------
// Order tracking. Customer owner OR admin/staff OR assigned rider.
// --------------------------------------------------------------------------
async function loadOrderForAccess(req, key) {
  const order = await getOrderById(/^\d+$/.test(key) ? Number(key) : key);
  if (!order) {
    // try order_number
    const rows = await db.query('SELECT id FROM orders WHERE order_number = ? LIMIT 1', [key]);
    if (!rows[0]) throw ApiError.notFound('Order not found.');
    return getOrderById(rows[0].id);
  }
  return order;
}

async function canAccessOrder(req, order) {
  if (!req.user) return false;
  if ([ROLES.ADMIN, ROLES.STAFF].includes(req.user.role)) return true;
  if (order.user_id && String(order.user_id) === String(req.user.id)) return true;
  // Riders may access only orders assigned to them. Resolve the rider profile
  // from the DB because the access token does not carry a rider_id claim.
  if (req.user.role === ROLES.RIDER) {
    const rows = await db.query(
      `SELECT a.id FROM delivery_assignments a
       JOIN delivery_riders r ON r.id = a.rider_id
       WHERE a.order_id = ? AND r.user_id = ? LIMIT 1`,
      [order.id, req.user.id],
    );
    return rows.length > 0;
  }
  return false;
}

router.get('/tracking/:key', optionalAuthenticate, asyncHandler(async (req, res) => {
  const order = await loadOrderForAccess(req, req.params.key);
  // Order number lookup is allowed for tracking by code; otherwise require access.
  const tracking = {
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    payment_status: order.payment_status,
    payment_method: order.payment_method,
    delivery_area: order.delivery_area,
    estimated_delivery_at: order.estimated_delivery_at,
    created_at: order.created_at,
    history: await db.query('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id', [order.id]).catch(() => []),
    assignments: order.assignments,
  };
  return sendSuccess(res, tracking);
}));

// Latest live locations for an order (rider + customer). Order-number tracking is public.
router.get('/locations/:key', optionalAuthenticate, asyncHandler(async (req, res) => {
  const order = await loadOrderForAccess(req, req.params.key);
  const byNumber = !/^\d+$/.test(req.params.key);
  if (!byNumber && !await canAccessOrder(req, order)) throw ApiError.forbidden();
  const rows = await db.query(
    'SELECT id, kind, latitude, longitude, accuracy, created_at FROM delivery_locations WHERE order_id = ? ORDER BY id DESC LIMIT 100',
    [order.id],
  ).catch(() => []);
  return sendSuccess(res, {
    orderId: order.id,
    orderNumber: order.order_number,
    rider: rows.find((r) => r.kind === 'rider') || null,
    customer: rows.find((r) => r.kind === 'customer') || null,
    history: rows,
  });
}));

router.get('/:key', optionalAuthenticate, asyncHandler(async (req, res) => {
  const order = await loadOrderForAccess(req, req.params.key);
  // require access unless looked up strictly by order number for tracking
  const byNumber = !/^\d+$/.test(req.params.key);
  if (!byNumber && !await canAccessOrder(req, order)) throw ApiError.forbidden();
  return sendSuccess(res, order);
}));

// --------------------------------------------------------------------------
// Invoice (HTML). Customer owner / admin / staff.
// --------------------------------------------------------------------------
router.get('/:key/invoice', optionalAuthenticate, asyncHandler(async (req, res) => {
  const order = await loadOrderForAccess(req, req.params.key);
  const byNumber = !/^\d+$/.test(req.params.key);
  if (!byNumber && !await canAccessOrder(req, order)) throw ApiError.forbidden();
  const settings = await db.query("SELECT setting_key, setting_value FROM restaurant_settings");
  const html = renderInvoiceHtml(order, settings);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(html);
}));

// --------------------------------------------------------------------------
// Cancel own order (if still cancellable)
// --------------------------------------------------------------------------
router.post('/:id/cancel', authenticate, asyncHandler(async (req, res) => {
  const order = await getOrderById(Number(req.params.id));
  if (!order) throw ApiError.notFound('Order not found.');
  const isAdmin = [ROLES.ADMIN, ROLES.STAFF].includes(req.user.role);
  if (!isAdmin && String(order.user_id) !== String(req.user.id)) throw ApiError.forbidden();
  if ([ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED].includes(order.status)) {
    throw ApiError.conflict(`Order cannot be cancelled in status "${order.status}".`);
  }
  const updated = await changeOrderStatus(order.id, ORDER_STATUS.CANCELLED, { actor: req.user.id, note: req.body?.reason || 'Cancelled by user' });
  return sendSuccess(res, updated, 'Order cancelled');
}));

// --------------------------------------------------------------------------
// Leave a review for a delivered order
// --------------------------------------------------------------------------
router.post('/:id/review', authenticate, asyncHandler(async (req, res) => {
  const order = await getOrderById(Number(req.params.id));
  if (!order) throw ApiError.notFound('Order not found.');
  if (String(order.user_id) !== String(req.user.id)) throw ApiError.forbidden();
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw ApiError.badRequest('Rating must be 1-5.');
  const comment = (req.body?.comment || '').toString().slice(0, 1000);

  const [result] = await db.pool.query(
    'INSERT INTO reviews (user_id, order_id, food_id, rating, comment, is_approved) VALUES (?, ?, ?, ?, ?, 0)',
    [req.user.id, order.id, req.body?.food_id ? Number(req.body.food_id) : null, rating, comment],
  );
  return sendCreated(res, { id: result.insertId }, 'Review submitted');
}));

module.exports = router;

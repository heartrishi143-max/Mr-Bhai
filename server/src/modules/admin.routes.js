'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated, sendPaginated } = require('../utils/http');
const { hashPassword } = require('../utils/password');
const { normalizeSriLankanPhone, trimStr, isStrongPassword, isEmail } = require('../utils/validators');
const { authenticate } = require('../middleware/auth');
const { requireAdmin, requireAdminOrStaff } = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');
const { changeOrderStatus, assignRider, getOrderById } = require('../services/orderService');
const { ORDER_STATUSES, ORDER_STATUS, CURRENCY, COUNTRY, ROLES } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

/**
 * Admin routes accept either the numeric database id or the human-readable
 * order number. Resolving here prevents `Number('AF-...') === NaN` from ever
 * reaching SQL ("Unknown column 'NaN' in 'WHERE'").
 */
async function resolveOrderId(raw) {
  const key = String(raw ?? '').trim();
  if (/^\d+$/.test(key)) return Number(key);
  if (key) {
    const rows = await db.query('SELECT id FROM orders WHERE order_number = ? LIMIT 1', [key]);
    if (rows[0]) return rows[0].id;
  }
  throw ApiError.notFound('Order not found.');
}

// --------------------------------------------------------------------------
// DASHBOARD
// --------------------------------------------------------------------------
router.get('/dashboard', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const one = async (sql, params = []) => (await db.query(sql, params))[0];

  const totals = await one(
    `SELECT
       COUNT(*) AS total_orders,
       COALESCE(SUM(total_amount),0) AS total_revenue,
       COALESCE(SUM(CASE WHEN DATE(created_at)=CURDATE() THEN total_amount ELSE 0 END),0) AS todays_sales,
       COALESCE(SUM(CASE WHEN YEAR(created_at)=YEAR(CURDATE()) AND MONTH(created_at)=MONTH(CURDATE()) THEN total_amount ELSE 0 END),0) AS monthly_sales,
       COALESCE(SUM(CASE WHEN status NOT IN ('Delivered','Cancelled') THEN 1 ELSE 0 END),0) AS pending_orders,
       COALESCE(SUM(CASE WHEN status='Delivered' THEN 1 ELSE 0 END),0) AS completed_orders,
       COALESCE(SUM(CASE WHEN status='Cancelled' THEN 1 ELSE 0 END),0) AS cancelled_orders,
       COALESCE(SUM(CASE WHEN DATE(created_at)=CURDATE() THEN 1 ELSE 0 END),0) AS todays_orders
     FROM orders`,
  );

  const customerStats = await one(
    `SELECT COUNT(*) AS total_customers,
            COALESCE(SUM(CASE WHEN DATE(created_at)=CURDATE() THEN 1 ELSE 0 END),0) AS new_today
     FROM users WHERE role='customer'`,
  );

  const popularFoods = await db.query(
    `SELECT oi.food_id, oi.food_name, SUM(oi.quantity) AS total_qty, COALESCE(SUM(oi.subtotal),0) AS revenue
     FROM order_items oi GROUP BY oi.food_id, oi.food_name ORDER BY total_qty DESC LIMIT 10`,
  );

  const salesByDay = await db.query(
    `SELECT DATE(created_at) AS day, COUNT(*) AS orders, COALESCE(SUM(total_amount),0) AS revenue
     FROM orders WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
     GROUP BY DATE(created_at) ORDER BY day`,
  );

  const byStatus = await db.query('SELECT status, COUNT(*) AS count FROM orders GROUP BY status');

  return sendSuccess(res, {
    currency: CURRENCY,
    totals: { ...totals, ...customerStats },
    popularFoods,
    salesByDay,
    byStatus,
    orderStatuses: ORDER_STATUSES,
  });
}));

// --------------------------------------------------------------------------
// ORDERS
// --------------------------------------------------------------------------
router.get('/orders', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const offset = (page - 1) * limit;
  const where = []; const params = [];
  if (req.query.status) { where.push('o.status = ?'); params.push(req.query.status); }
  if (req.query.delivery_area || req.query.deliveryArea) { where.push('o.delivery_area = ?'); params.push(req.query.delivery_area || req.query.deliveryArea); }
  if (req.query.payment_status) { where.push('o.payment_status = ?'); params.push(req.query.payment_status); }
  if (req.query.search) { where.push('(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)'); const l = `%${req.query.search}%`; params.push(l, l, l); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const count = await db.query(`SELECT COUNT(*) AS total FROM orders o ${whereSql}`, params);
  const orders = await db.query(`SELECT o.* FROM orders o ${whereSql} ORDER BY o.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  for (const o of orders) {
    o.items = await db.query('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
    o.assignments = await db.query('SELECT * FROM delivery_assignments WHERE order_id = ?', [o.id]);
  }
  return sendPaginated(res, orders, { page, limit, total: count[0].total, totalPages: Math.ceil(count[0].total / limit) || 1 });
}));

router.get('/orders/:id', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const order = await getOrderById(await resolveOrderId(req.params.id));
  if (!order) throw ApiError.notFound('Order not found.');
  return sendSuccess(res, order);
}));

router.patch('/orders/:id/status', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const status = req.body?.status;
  if (!ORDER_STATUSES.includes(status)) throw ApiError.badRequest(`Invalid status. One of: ${ORDER_STATUSES.join(', ')}`);
  const updated = await changeOrderStatus(await resolveOrderId(req.params.id), status, { actor: req.user.id, note: req.body?.note || null });
  await logAudit(req, { action: 'order.status', entityType: 'orders', entityId: req.params.id, newValues: { status } });
  return sendSuccess(res, updated, 'Order status updated');
}));

router.post('/orders/:id/assign-rider', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const riderId = Number(req.body?.riderId ?? req.body?.rider_id);
  if (!riderId) throw ApiError.badRequest('riderId required.');
  const updated = await assignRider(await resolveOrderId(req.params.id), riderId, req.user.id, req.body?.notes || null);
  await logAudit(req, { action: 'order.assign_rider', entityType: 'orders', entityId: req.params.id, newValues: { riderId } });
  return sendSuccess(res, updated, 'Rider assigned');
}));

router.patch('/orders/:id/payment', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const paymentStatus = req.body?.payment_status || req.body?.paymentStatus;
  const allowed = ['Pending', 'Paid', 'Failed', 'Refunded'];
  if (!allowed.includes(paymentStatus)) throw ApiError.badRequest(`payment_status must be one of ${allowed.join(', ')}`);
  const orderId = await resolveOrderId(req.params.id);
  await db.query('UPDATE orders SET payment_status = ? WHERE id = ?', [paymentStatus, orderId]);
  await db.query('UPDATE payments SET status = ?, paid_at = IF(? = "Paid", NOW(), paid_at) WHERE order_id = ?', [paymentStatus, paymentStatus, orderId]);
  await logAudit(req, { action: 'order.payment', entityType: 'orders', entityId: orderId, newValues: { paymentStatus } });
  return sendSuccess(res, await getOrderById(orderId), 'Payment updated');
}));

// --------------------------------------------------------------------------
// CUSTOMERS
// --------------------------------------------------------------------------
router.get('/customers', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const offset = (page - 1) * limit;
  const search = req.query.search ? `%${req.query.search}%` : null;
  const where = "role='customer'" + (search ? ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)' : '');
  const params = search ? [search, search, search] : [];
  const count = await db.query(`SELECT COUNT(*) AS total FROM users WHERE ${where}`, params);
  const rows = await db.query(
    `SELECT id, name, email, phone, is_active, created_at, last_login_at,
            (SELECT COUNT(*) FROM orders o WHERE o.user_id = users.id) AS order_count,
            (SELECT COALESCE(SUM(total_amount),0) FROM orders o WHERE o.user_id = users.id AND o.status='Delivered') AS total_spent
     FROM users WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return sendPaginated(res, rows, { page, limit, total: count[0].total, totalPages: Math.ceil(count[0].total / limit) || 1 });
}));

router.get('/customers/:id', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const user = await db.query('SELECT id, name, email, phone, role, is_active, created_at, last_login_at FROM users WHERE id = ? LIMIT 1', [id]);
  if (!user[0]) throw ApiError.notFound('Customer not found.');
  const addresses = await db.query('SELECT * FROM customer_addresses WHERE user_id = ?', [id]);
  const orders = await db.query('SELECT id, order_number, total_amount, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50', [id]);
  return sendSuccess(res, { ...user[0], addresses, orders });
}));

router.patch('/customers/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const isActive = b.is_active !== undefined || b.isActive !== undefined ? ((b.is_active ?? b.isActive) ? 1 : 0) : null;
  if (isActive !== null) await db.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, id]);
  await logAudit(req, { action: 'customer.update', entityType: 'users', entityId: id, newValues: { isActive } });
  return sendSuccess(res, null, 'Customer updated');
}));

// --------------------------------------------------------------------------
// STAFF MANAGEMENT
// --------------------------------------------------------------------------
router.get('/staff', requireAdmin, asyncHandler(async (req, res) => {
  const rows = await db.query("SELECT id, name, email, phone, role, is_active, created_at, last_login_at FROM users WHERE role IN ('staff','admin') ORDER BY id DESC");
  return sendSuccess(res, rows);
}));

router.post('/staff', requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = trimStr(b.name);
  const email = b.email ? trimStr(b.email).toLowerCase() : null;
  const phone = b.phone ? normalizeSriLankanPhone(b.phone) : null;
  const role = b.role === 'admin' ? 'admin' : 'staff';
  if (!name) throw ApiError.badRequest('Name required.');
  if (!isStrongPassword(b.password)) throw ApiError.badRequest('Password must be at least 8 chars with a letter and number.');
  if (email && !isEmail(email)) throw ApiError.badRequest('Invalid email.');
  if (b.phone && !phone) throw ApiError.badRequest('Invalid Sri Lankan phone.');
  const dup = await db.query('SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1', [email, phone]);
  if (dup.length) throw ApiError.conflict('Email or phone already in use.');

  const [result] = await db.pool.query(
    `INSERT INTO users (name, email, phone, password_hash, role, country, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [name, email, phone, await hashPassword(b.password), role, COUNTRY],
  );
  await logAudit(req, { action: 'staff.create', entityType: 'users', entityId: result.insertId, newValues: { name, role } });
  return sendCreated(res, { id: result.insertId }, 'Staff created');
}));

router.patch('/staff/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const sets = []; const params = [];
  if (b.is_active !== undefined || b.isActive !== undefined) { sets.push('is_active = ?'); params.push((b.is_active ?? b.isActive) ? 1 : 0); }
  if (b.role && ['staff', 'admin'].includes(b.role)) { sets.push('role = ?'); params.push(b.role); }
  if (b.name) { sets.push('name = ?'); params.push(trimStr(b.name)); }
  if (b.password) { if (!isStrongPassword(b.password)) throw ApiError.badRequest('Weak password.'); sets.push('password_hash = ?'); params.push(await hashPassword(b.password)); }
  if (sets.length) { params.push(id); await db.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ? AND role IN ('staff','admin')`, params); }
  await logAudit(req, { action: 'staff.update', entityType: 'users', entityId: id });
  return sendSuccess(res, null, 'Staff updated');
}));

router.delete('/staff/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw ApiError.badRequest('You cannot remove yourself.');
  await db.query("UPDATE users SET is_active = 0 WHERE id = ? AND role IN ('staff','admin')", [id]);
  await logAudit(req, { action: 'staff.deactivate', entityType: 'users', entityId: id });
  return sendSuccess(res, null, 'Staff deactivated');
}));

// --------------------------------------------------------------------------
// DELIVERY RIDER MANAGEMENT
// --------------------------------------------------------------------------
router.get('/riders', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT r.*, u.email, u.is_active AS account_active,
       (SELECT COUNT(*) FROM delivery_assignments a WHERE a.rider_id = r.id AND a.status='Delivered') AS delivered_count
     FROM delivery_riders r LEFT JOIN users u ON u.id = r.user_id ORDER BY r.id DESC`,
  );
  return sendSuccess(res, rows);
}));

router.post('/riders', requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = trimStr(b.name);
  const phone = normalizeSriLankanPhone(b.phone || '');
  if (!name) throw ApiError.badRequest('Name required.');
  if (!phone) throw ApiError.badRequest('Valid Sri Lankan phone required.');
  if (!isStrongPassword(b.password)) throw ApiError.badRequest('Password must be at least 8 chars with a letter and number.');
  const email = b.email ? trimStr(b.email).toLowerCase() : null;

  const id = await db.withTransaction(async (conn) => {
    const [dup] = await conn.query('SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1', [email, phone]);
    if (dup[0]) throw ApiError.conflict('Email or phone already in use.');
    const [userResult] = await conn.query(
      `INSERT INTO users (name, email, phone, password_hash, role, country, is_active) VALUES (?, ?, ?, ?, 'rider', ?, 1)`,
      [name, email, phone, await hashPassword(b.password), COUNTRY],
    );
    const [riderResult] = await conn.query(
      `INSERT INTO delivery_riders (user_id, name, phone, email, vehicle_type, vehicle_number, license_number, is_active, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`,
      [userResult.insertId, name, phone, email, trimStr(b.vehicle_type || b.vehicleType || 'Motorcycle'), trimStr(b.vehicle_number || b.vehicleNumber || ''), trimStr(b.license_number || b.licenseNumber || '')],
    );
    return riderResult.insertId;
  });
  await logAudit(req, { action: 'rider.create', entityType: 'delivery_riders', entityId: id });
  return sendCreated(res, { id }, 'Rider created');
}));

router.patch('/riders/:id', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const sets = []; const params = [];
  if (b.is_active !== undefined || b.isActive !== undefined) { sets.push('is_active = ?'); params.push((b.is_active ?? b.isActive) ? 1 : 0); }
  if (b.is_available !== undefined || b.isAvailable !== undefined) { sets.push('is_available = ?'); params.push((b.is_available ?? b.isAvailable) ? 1 : 0); }
  if (b.name) { sets.push('name = ?'); params.push(trimStr(b.name)); }
  if (b.vehicle_type || b.vehicleType) { sets.push('vehicle_type = ?'); params.push(trimStr(b.vehicle_type || b.vehicleType)); }
  if (b.vehicle_number || b.vehicleNumber) { sets.push('vehicle_number = ?'); params.push(trimStr(b.vehicle_number || b.vehicleNumber)); }
  if (sets.length) { params.push(id); await db.query(`UPDATE delivery_riders SET ${sets.join(', ')} WHERE id = ?`, params); }
  await logAudit(req, { action: 'rider.update', entityType: 'delivery_riders', entityId: id });
  return sendSuccess(res, null, 'Rider updated');
}));

router.delete('/riders/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await db.withTransaction(async (conn) => {
    const [r] = await conn.query('SELECT user_id FROM delivery_riders WHERE id = ? LIMIT 1', [id]);
    await conn.query('UPDATE delivery_riders SET is_active = 0, is_available = 0 WHERE id = ?', [id]);
    if (r[0] && r[0].user_id) await conn.query('UPDATE users SET is_active = 0 WHERE id = ?', [r[0].user_id]);
  });
  await logAudit(req, { action: 'rider.deactivate', entityType: 'delivery_riders', entityId: id });
  return sendSuccess(res, null, 'Rider deactivated');
}));

// --------------------------------------------------------------------------
// INVENTORY
// --------------------------------------------------------------------------
router.get('/inventory', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT f.id, f.name, f.sku, f.stock_quantity, f.is_available, c.name AS category_name
     FROM foods f LEFT JOIN categories c ON c.id=f.category_id ORDER BY f.stock_quantity ASC, f.name`,
  );
  return sendSuccess(res, rows);
}));

router.patch('/inventory/:id', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  if (b.stock_quantity !== undefined || b.stockQuantity !== undefined) {
    const s = b.stock_quantity ?? b.stockQuantity;
    await db.query('UPDATE foods SET stock_quantity = ? WHERE id = ?', [s === null || s === '' ? null : Number(s), id]);
  }
  if (b.is_available !== undefined || b.isAvailable !== undefined) {
    await db.query('UPDATE foods SET is_available = ? WHERE id = ?', [(b.is_available ?? b.isAvailable) ? 1 : 0, id]);
  }
  await logAudit(req, { action: 'inventory.update', entityType: 'foods', entityId: id, newValues: b });
  const rows = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [id]);
  return sendSuccess(res, rows[0], 'Inventory updated');
}));

// --------------------------------------------------------------------------
// REPORTS
// --------------------------------------------------------------------------
router.get('/reports/sales', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const from = req.query.from || '1970-01-01';
  const to = req.query.to || '2999-12-31';
  const groupBy = req.query.groupBy || 'day';
  const fmt = groupBy === 'month' ? '%Y-%m' : groupBy === 'year' ? '%Y' : '%Y-%m-%d';
  const rows = await db.query(
    `SELECT DATE_FORMAT(created_at, ?) AS period, COUNT(*) AS orders,
            COALESCE(SUM(subtotal),0) AS subtotal, COALESCE(SUM(discount_amount),0) AS discount,
            COALESCE(SUM(delivery_charge),0) AS delivery, COALESCE(SUM(total_amount),0) AS revenue
     FROM orders WHERE created_at >= ? AND created_at <= ? AND status <> 'Cancelled'
     GROUP BY period ORDER BY period`,
    [fmt, from, `${to} 23:59:59`],
  );
  const totals = await db.query(
    `SELECT COUNT(*) AS orders, COALESCE(SUM(total_amount),0) AS revenue
     FROM orders WHERE created_at >= ? AND created_at <= ? AND status <> 'Cancelled'`,
    [from, `${to} 23:59:59`],
  );
  return sendSuccess(res, { currency: CURRENCY, from, to, groupBy, rows, totals: totals[0] });
}));

router.get('/reports/areas', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT delivery_area, COUNT(*) AS orders, COALESCE(SUM(total_amount),0) AS revenue
     FROM orders WHERE status <> 'Cancelled' GROUP BY delivery_area ORDER BY revenue DESC`,
  );
  return sendSuccess(res, rows);
}));

// --------------------------------------------------------------------------
// RESTAURANT SETTINGS
// --------------------------------------------------------------------------
router.get('/settings', requireAdminOrStaff, asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT * FROM restaurant_settings ORDER BY setting_key');
  const map = {};
  for (const r of rows) map[r.setting_key] = r.setting_value;
  return sendSuccess(res, { settings: map, raw: rows, country: COUNTRY, currency: CURRENCY });
}));

router.put('/settings', requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  // Country locked to Sri Lanka; currency locked to LKR. Cannot add delivery areas here.
  const forbiddenKeys = ['country', 'currency'];
  const entries = b.settings && typeof b.settings === 'object' ? Object.entries(b.settings) : Object.entries(b);

  for (const [key, value] of entries) {
    if (forbiddenKeys.includes(key)) continue; // ignore attempts to change locked values
    if (key === 'restaurant_name' && !trimStr(value)) throw ApiError.badRequest('restaurant_name cannot be empty.');
    await db.query(
      'INSERT INTO restaurant_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
      [trimStr(key), value == null ? '' : String(value)],
    );
  }
  // always re-assert locked values
  await db.query("INSERT INTO restaurant_settings (setting_key, setting_value) VALUES ('country', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)", [COUNTRY]);
  await db.query("INSERT INTO restaurant_settings (setting_key, setting_value) VALUES ('currency', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)", [CURRENCY]);

  await logAudit(req, { action: 'settings.update', entityType: 'restaurant_settings', newValues: b });
  const rows = await db.query('SELECT * FROM restaurant_settings ORDER BY setting_key');
  const map = {}; for (const r of rows) map[r.setting_key] = r.setting_value;
  return sendSuccess(res, { settings: map }, 'Settings saved');
}));

// --------------------------------------------------------------------------
// AUDIT LOGS
// --------------------------------------------------------------------------
router.get('/audit-logs', requireAdmin, asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const offset = (page - 1) * limit;
  const count = await db.query('SELECT COUNT(*) AS total FROM audit_logs');
  const rows = await db.query(
    `SELECT a.*, u.name AS user_name FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT ? OFFSET ?`,
    [limit, offset],
  );
  return sendPaginated(res, rows, { page, limit, total: count[0].total, totalPages: Math.ceil(count[0].total / limit) || 1 });
}));

module.exports = router;

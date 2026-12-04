'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { toMoney, canonicalAreaName, trimStr } = require('../utils/validators');
const { listAreas, checkAvailability, assertCannotAddArea, SUPPORTED_DELIVERY_AREAS } = require('../services/deliveryAreaService');
const { authenticate } = require('../middleware/auth');
const { requireAdmin, requireAdminOrStaff } = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');
const { COUNTRY, DELIVERY_UNAVAILABLE_MESSAGE } = require('../config/constants');

const router = express.Router();

// Public: list supported areas + which are active.
router.get('/', asyncHandler(async (req, res) => {
  const areas = await listAreas();
  return sendSuccess(res, areas, 'Delivery areas', 200, {
    supportedAreas: SUPPORTED_DELIVERY_AREAS,
    country: COUNTRY,
    message: DELIVERY_UNAVAILABLE_MESSAGE,
  });
}));

// Public: check availability for a given area.
router.get('/check', asyncHandler(async (req, res) => {
  const result = await checkAvailability(req.query.area || req.query.name || '');
  return sendSuccess(res, result, result.message);
}));

router.get('/:name', asyncHandler(async (req, res) => {
  const canonical = canonicalAreaName(req.params.name);
  if (!canonical) throw new ApiError(404, DELIVERY_UNAVAILABLE_MESSAGE, null, 'DELIVERY_AREA_NOT_SUPPORTED');
  const rows = await db.query('SELECT * FROM delivery_areas WHERE name = ? AND country = ? LIMIT 1', [canonical, COUNTRY]);
  if (!rows[0]) throw ApiError.notFound('Delivery area not found.');
  return sendSuccess(res, rows[0]);
}));

// ---- Admin: manage the four supported areas ONLY ----
// No create. No delete. Country locked. Name locked. Cannot add outside areas.

router.post('/', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  assertCannotAddArea();
}));

router.delete('/:name', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  throw ApiError.forbidden('Delivery areas cannot be deleted. The four supported areas are permanent.');
}));

router.put('/:name', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const canonical = canonicalAreaName(req.params.name);
  if (!canonical || !SUPPORTED_DELIVERY_AREAS.includes(canonical)) {
    throw new ApiError(404, DELIVERY_UNAVAILABLE_MESSAGE, null, 'DELIVERY_AREA_NOT_SUPPORTED');
  }

  const rows = await db.query('SELECT * FROM delivery_areas WHERE name = ? AND country = ? LIMIT 1', [canonical, COUNTRY]);
  const before = rows[0];
  if (!before) throw ApiError.notFound('Delivery area not found.');

  const b = req.body || {};

  // Hard guards: cannot rename, cannot change country, cannot create.
  if (b.name !== undefined && canonicalAreaName(b.name) !== canonical) {
    throw ApiError.forbidden('Delivery area name cannot be changed.');
  }
  if (b.country !== undefined && String(b.country).trim().toLowerCase() !== COUNTRY.toLowerCase()) {
    throw ApiError.forbidden('Delivery is Sri Lanka only; country cannot be changed.');
  }

  // editable fields only
  let deliveryCharge = before.delivery_charge;
  if (b.deliveryCharge !== undefined || b.delivery_charge !== undefined) {
    deliveryCharge = toMoney(b.deliveryCharge ?? b.delivery_charge);
    if (!Number.isFinite(deliveryCharge) || deliveryCharge < 0) throw ApiError.badRequest('Delivery charge must be a non-negative number.');
  }
  let minOrder = before.min_order_amount;
  if (b.minOrderAmount !== undefined || b.min_order_amount !== undefined) {
    minOrder = toMoney(b.minOrderAmount ?? b.min_order_amount);
    if (!Number.isFinite(minOrder) || minOrder < 0) throw ApiError.badRequest('Minimum order amount must be a non-negative number.');
  }
  let estimatedMinutes = before.estimated_minutes;
  if (b.estimatedMinutes !== undefined || b.estimated_minutes !== undefined) {
    estimatedMinutes = Number(b.estimatedMinutes ?? b.estimated_minutes);
    if (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 0) throw ApiError.badRequest('Estimated minutes must be a non-negative integer.');
  }
  let isActive = before.is_active;
  if (b.isActive !== undefined || b.is_active !== undefined) {
    isActive = (b.isActive ?? b.is_active) ? 1 : 0;
  }

  await db.query(
    'UPDATE delivery_areas SET delivery_charge = ?, min_order_amount = ?, estimated_minutes = ?, is_active = ? WHERE name = ? AND country = ?',
    [deliveryCharge, minOrder, estimatedMinutes, isActive, canonical, COUNTRY],
  );

  const after = await db.query('SELECT * FROM delivery_areas WHERE name = ? LIMIT 1', [canonical]);
  await logAudit(req, { action: 'delivery_area.update', entityType: 'delivery_areas', entityId: canonical, oldValues: before, newValues: after[0] });
  return sendSuccess(res, after[0], 'Delivery area updated');
}));

// Admin stats per area.
router.get('/:name/stats', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const canonical = canonicalAreaName(req.params.name);
  if (!canonical) throw ApiError.notFound('Delivery area not found.');
  const orderStats = await db.query(
    `SELECT COUNT(*) AS total_orders,
            COALESCE(SUM(total_amount),0) AS total_revenue,
            COALESCE(SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END),0) AS delivered,
            COALESCE(SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END),0) AS cancelled,
            COALESCE(SUM(CASE WHEN status NOT IN ('Delivered','Cancelled') THEN 1 ELSE 0 END),0) AS pending
     FROM orders WHERE delivery_area = ?`,
    [canonical],
  );
  const recent = await db.query('SELECT id, order_number, customer_name, total_amount, status, created_at FROM orders WHERE delivery_area = ? ORDER BY id DESC LIMIT 20', [canonical]);
  return sendSuccess(res, { area: canonical, stats: orderStats[0], recentOrders: recent });
}));

module.exports = router;

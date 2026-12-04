'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/http');
const { trimStr, toMoney } = require('../utils/validators');
const { authenticate } = require('../middleware/auth');
const { requireAdmin, requireAdminOrStaff } = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');

const router = express.Router();

// Public: validate a coupon against a subtotal (server re-validates at order time).
router.post('/validate', asyncHandler(async (req, res) => {
  const code = trimStr(req.body?.code || '').toUpperCase();
  const subtotal = toMoney(req.body?.subtotal || 0);
  if (!code) throw ApiError.badRequest('Promo code required.');

  const rows = await db.query('SELECT * FROM coupons WHERE code = ? LIMIT 1', [code]);
  const c = rows[0];
  if (!c) return sendSuccess(res, { valid: false, message: 'Invalid promo code.' });
  const now = new Date();
  if (!c.is_active) return sendSuccess(res, { valid: false, message: 'Promo code inactive.' });
  if (c.starts_at && new Date(c.starts_at) > now) return sendSuccess(res, { valid: false, message: 'Promo code not active yet.' });
  if (c.expires_at && new Date(c.expires_at) < now) return sendSuccess(res, { valid: false, message: 'Promo code expired.' });
  if (c.min_order_amount != null && subtotal < Number(c.min_order_amount)) return sendSuccess(res, { valid: false, message: `Minimum order LKR ${Number(c.min_order_amount).toFixed(2)}.` });
  if (c.usage_limit != null && c.used_count >= c.usage_limit) return sendSuccess(res, { valid: false, message: 'Promo code usage limit reached.' });

  let discount = c.discount_type === 'percentage' ? (subtotal * Number(c.discount_value)) / 100 : Number(c.discount_value);
  if (c.max_discount != null) discount = Math.min(discount, Number(c.max_discount));
  discount = toMoney(Math.min(discount, subtotal));
  return sendSuccess(res, { valid: true, code: c.code, discountType: c.discount_type, discount, message: `Promo applied: -LKR ${discount.toFixed(2)}` });
}));

// Admin: list
router.get('/', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT * FROM coupons ORDER BY id DESC');
  return sendSuccess(res, rows);
}));

router.post('/', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const code = trimStr(b.code).toUpperCase();
  if (!code) throw ApiError.badRequest('Coupon code required.');
  const discountType = b.discount_type || b.discountType || 'percentage';
  if (!['percentage', 'fixed'].includes(discountType)) throw ApiError.badRequest('discount_type must be percentage or fixed.');
  const discountValue = toMoney(b.discount_value ?? b.discountValue);
  if (!Number.isFinite(discountValue) || discountValue <= 0) throw ApiError.badRequest('discount_value must be > 0.');
  if (discountType === 'percentage' && discountValue > 100) throw ApiError.badRequest('Percentage cannot exceed 100.');

  const [result] = await db.pool.query(
    `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, per_user_limit, starts_at, expires_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [code, trimStr(b.description || ''), discountType, discountValue,
      b.min_order_amount != null ? toMoney(b.min_order_amount) : (b.minOrderAmount != null ? toMoney(b.minOrderAmount) : null),
      b.max_discount != null ? toMoney(b.max_discount) : (b.maxDiscount != null ? toMoney(b.maxDiscount) : null),
      b.usage_limit != null ? Number(b.usage_limit) : (b.usageLimit != null ? Number(b.usageLimit) : null),
      b.per_user_limit != null ? Number(b.per_user_limit) : (b.perUserLimit != null ? Number(b.perUserLimit) : null),
      b.starts_at || b.startsAt || null, b.expires_at || b.expiresAt || null, b.is_active === 0 ? 0 : 1],
  );
  const rows = await db.query('SELECT * FROM coupons WHERE id = ? LIMIT 1', [result.insertId]);
  await logAudit(req, { action: 'coupon.create', entityType: 'coupons', entityId: result.insertId, newValues: rows[0] });
  return sendCreated(res, rows[0], 'Coupon created');
}));

router.put('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM coupons WHERE id = ? LIMIT 1', [id]);
  if (!existing[0]) throw ApiError.notFound('Coupon not found.');
  const b = req.body || {}; const e = existing[0];
  const code = b.code !== undefined ? trimStr(b.code).toUpperCase() : e.code;
  const discountType = b.discount_type || b.discountType || e.discount_type;
  const discountValue = b.discount_value !== undefined || b.discountValue !== undefined ? toMoney(b.discount_value ?? b.discountValue) : e.discount_value;
  const minOrder = b.min_order_amount !== undefined || b.minOrderAmount !== undefined ? (b.min_order_amount ?? b.minOrderAmount) : e.min_order_amount;
  const maxDiscount = b.max_discount !== undefined || b.maxDiscount !== undefined ? (b.max_discount ?? b.maxDiscount) : e.max_discount;
  const usageLimit = b.usage_limit !== undefined || b.usageLimit !== undefined ? (b.usage_limit ?? b.usageLimit) : e.usage_limit;
  const perUserLimit = b.per_user_limit !== undefined || b.perUserLimit !== undefined ? (b.per_user_limit ?? b.perUserLimit) : e.per_user_limit;
  const startsAt = b.starts_at !== undefined || b.startsAt !== undefined ? (b.starts_at ?? b.startsAt) : e.starts_at;
  const expiresAt = b.expires_at !== undefined || b.expiresAt !== undefined ? (b.expires_at ?? b.expiresAt) : e.expires_at;
  const isActive = b.is_active !== undefined || b.isActive !== undefined ? ((b.is_active ?? b.isActive) ? 1 : 0) : e.is_active;

  await db.query(
    `UPDATE coupons SET code=?, description=?, discount_type=?, discount_value=?, min_order_amount=?, max_discount=?, usage_limit=?, per_user_limit=?, starts_at=?, expires_at=?, is_active=? WHERE id=?`,
    [code, b.description !== undefined ? trimStr(b.description) : e.description, discountType, discountValue,
      minOrder != null ? toMoney(minOrder) : null, maxDiscount != null ? toMoney(maxDiscount) : null,
      usageLimit != null ? Number(usageLimit) : null, perUserLimit != null ? Number(perUserLimit) : null,
      startsAt || null, expiresAt || null, isActive, id],
  );
  const rows = await db.query('SELECT * FROM coupons WHERE id = ? LIMIT 1', [id]);
  await logAudit(req, { action: 'coupon.update', entityType: 'coupons', entityId: id, oldValues: e, newValues: rows[0] });
  return sendSuccess(res, rows[0], 'Coupon updated');
}));

router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.body?.id || req.params.id);
  await db.query('UPDATE coupons SET is_active = 0 WHERE id = ?', [id]);
  await logAudit(req, { action: 'coupon.deactivate', entityType: 'coupons', entityId: id });
  return sendSuccess(res, null, 'Coupon deactivated');
}));

module.exports = router;

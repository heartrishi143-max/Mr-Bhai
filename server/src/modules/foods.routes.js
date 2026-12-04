'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated, sendPaginated } = require('../utils/http');
const { trimStr, toMoney, isPositiveInt } = require('../utils/validators');
const { authenticate } = require('../middleware/auth');
const { requireAdmin, requireAdminOrStaff } = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');

const router = express.Router();

function slugify(s) {
  return trimStr(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// GET /api/foods?category=&search=&popular=&available=&page=&limit=&sort=
router.get('/', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 24));
  const offset = (page - 1) * limit;

  const where = [];
  const params = [];

  // category by id, slug or name
  if (req.query.category) {
    const cat = req.query.category;
    where.push('(c.id = ? OR c.slug = ? OR c.name = ?)');
    params.push(cat, cat, cat);
  }
  if (req.query.search) {
    where.push('(f.name LIKE ? OR f.description LIKE ?)');
    const like = `%${req.query.search}%`;
    params.push(like, like);
  }
  if (req.query.popular === 'true' || req.query.popular === '1') where.push('f.is_popular = 1');
  if (req.query.available !== 'false') where.push('f.is_available = 1');

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const countRows = await db.query(
    `SELECT COUNT(*) AS total FROM foods f LEFT JOIN categories c ON c.id = f.category_id ${whereSql}`,
    params,
  );
  const total = countRows[0].total;

  let orderSql = 'f.id DESC';
  const sort = req.query.sort;
  if (sort === 'price_asc') orderSql = 'f.price ASC';
  else if (sort === 'price_desc') orderSql = 'f.price DESC';
  else if (sort === 'name') orderSql = 'f.name ASC';
  else if (sort === 'popular') orderSql = 'f.is_popular DESC, f.id DESC';

  const rows = await db.query(
    `SELECT f.*, c.name AS category_name, c.slug AS category_slug
     FROM foods f LEFT JOIN categories c ON c.id = f.category_id
     ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return sendPaginated(res, rows, { page, limit, total, totalPages: Math.ceil(total / limit) || 1 });
}));

router.get('/popular', asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT f.*, c.name AS category_name FROM foods f LEFT JOIN categories c ON c.id=f.category_id WHERE f.is_available=1 AND f.is_popular=1 ORDER BY f.id DESC LIMIT 12');
  return sendSuccess(res, rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = req.params.id;
  const rows = await db.query(
    `SELECT f.*, c.name AS category_name, c.slug AS category_slug
     FROM foods f LEFT JOIN categories c ON c.id=f.category_id
     WHERE f.id = ? OR f.slug = ? LIMIT 1`,
    [id, id],
  );
  if (!rows[0]) throw ApiError.notFound('Food not found.');
  const reviews = await db.query(
    'SELECT r.*, u.name AS user_name FROM reviews r LEFT JOIN users u ON u.id=r.user_id WHERE r.food_id = ? AND r.is_approved = 1 ORDER BY r.id DESC LIMIT 20',
    [rows[0].id],
  );
  return sendSuccess(res, { ...rows[0], reviews });
}));

// ---- Admin food management ----

function readFoodBody(b, existing = {}) {
  const name = b.name !== undefined ? trimStr(b.name) : existing.name;
  const categoryId = b.category_id !== undefined || b.categoryId !== undefined
    ? Number(b.category_id ?? b.categoryId)
    : existing.category_id;
  const description = b.description !== undefined ? trimStr(b.description) : existing.description;
  const price = b.price !== undefined ? toMoney(b.price) : existing.price;
  let discountPrice = existing.discount_price ?? null;
  if (b.discount_price !== undefined || b.discountPrice !== undefined) {
    const dp = b.discount_price ?? b.discountPrice;
    discountPrice = dp === null || dp === '' || dp === undefined ? null : toMoney(dp);
  }
  const imageUrl = b.image_url !== undefined || b.imageUrl !== undefined ? (b.image_url ?? b.imageUrl) : existing.image_url;
  const isAvailable = b.is_available !== undefined || b.isAvailable !== undefined ? ((b.is_available ?? b.isAvailable) ? 1 : 0) : (existing.is_available ?? 1);
  const isPopular = b.is_popular !== undefined || b.isPopular !== undefined ? ((b.is_popular ?? b.isPopular) ? 1 : 0) : (existing.is_popular ?? 0);
  const prepTime = b.preparation_time_minutes !== undefined || b.preparationTimeMinutes !== undefined
    ? (Number(b.preparation_time_minutes ?? b.preparationTimeMinutes) || 0)
    : (existing.preparation_time_minutes ?? 15);
  let stock = existing.stock_quantity ?? null;
  if (b.stock_quantity !== undefined || b.stockQuantity !== undefined) {
    const s = b.stock_quantity ?? b.stockQuantity;
    stock = s === null || s === '' || s === undefined ? null : Number(s);
  }
  const sku = b.sku !== undefined ? trimStr(b.sku) : existing.sku;
  const slug = b.slug !== undefined ? slugify(b.slug) : (existing.slug || slugify(name));

  return { name, categoryId, description, price, discountPrice, imageUrl, isAvailable, isPopular, prepTime, stock, sku, slug };
}

router.post('/', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const f = readFoodBody(req.body || {});
  if (!f.name) throw ApiError.badRequest('Food name is required.');
  if (!isPositiveInt(f.categoryId)) throw ApiError.badRequest('Valid category is required.');
  if (!Number.isFinite(f.price) || f.price < 0) throw ApiError.badRequest('Valid price is required.');
  if (f.discountPrice != null && (f.discountPrice < 0 || f.discountPrice >= f.price)) throw ApiError.badRequest('Discount price must be lower than price.');
  const cat = await db.query('SELECT id FROM categories WHERE id = ? LIMIT 1', [f.categoryId]);
  if (!cat[0]) throw ApiError.badRequest('Category not found.');

  // ensure unique slug
  let slug = f.slug; let i = 1;
  while ((await db.query('SELECT id FROM foods WHERE slug = ? LIMIT 1', [slug])).length) { slug = `${f.slug}-${i++}`; }

  const [result] = await db.pool.query(
    `INSERT INTO foods (category_id, name, slug, description, price, discount_price, image_url, is_available, is_popular, preparation_time_minutes, stock_quantity, sku)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [f.categoryId, f.name, slug, f.description || null, f.price, f.discountPrice, f.imageUrl || null, f.isAvailable, f.isPopular, f.prepTime, f.stock, f.sku || null],
  );
  const rows = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [result.insertId]);
  await logAudit(req, { action: 'food.create', entityType: 'foods', entityId: result.insertId, newValues: rows[0] });
  return sendCreated(res, rows[0], 'Food created');
}));

router.put('/:id', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existingRows = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [id]);
  if (!existingRows[0]) throw ApiError.notFound('Food not found.');
  const existing = existingRows[0];
  const f = readFoodBody(req.body || {}, existing);

  if (!f.name) throw ApiError.badRequest('Food name is required.');
  if (!Number.isFinite(f.price) || f.price < 0) throw ApiError.badRequest('Valid price is required.');
  if (f.discountPrice != null && (f.discountPrice < 0 || f.discountPrice >= f.price)) throw ApiError.badRequest('Discount price must be lower than price.');
  if (!isPositiveInt(f.categoryId)) throw ApiError.badRequest('Valid category is required.');

  await db.query(
    `UPDATE foods SET category_id=?, name=?, slug=?, description=?, price=?, discount_price=?, image_url=?, is_available=?, is_popular=?, preparation_time_minutes=?, stock_quantity=?, sku=? WHERE id=?`,
    [f.categoryId, f.name, f.slug, f.description || null, f.price, f.discountPrice, f.imageUrl || null, f.isAvailable, f.isPopular, f.prepTime, f.stock, f.sku || null, id],
  );
  const rows = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [id]);
  await logAudit(req, { action: 'food.update', entityType: 'foods', entityId: id, oldValues: existing, newValues: rows[0] });
  return sendSuccess(res, rows[0], 'Food updated');
}));

// quick availability + stock + price patch
router.patch('/:id', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [id]);
  if (!existing[0]) throw ApiError.notFound('Food not found.');
  const b = req.body || {};
  const sets = []; const params = [];
  if (b.is_available !== undefined || b.isAvailable !== undefined) { sets.push('is_available = ?'); params.push((b.is_available ?? b.isAvailable) ? 1 : 0); }
  if (b.stock_quantity !== undefined || b.stockQuantity !== undefined) { sets.push('stock_quantity = ?'); const s = b.stock_quantity ?? b.stockQuantity; params.push(s === null || s === '' ? null : Number(s)); }
  if (b.price !== undefined) { const p = toMoney(b.price); if (p < 0) throw ApiError.badRequest('Price invalid.'); sets.push('price = ?'); params.push(p); }
  if (b.discount_price !== undefined || b.discountPrice !== undefined) { const dp = b.discount_price ?? b.discountPrice; sets.push('discount_price = ?'); params.push(dp === null || dp === '' ? null : toMoney(dp)); }
  if (b.is_popular !== undefined || b.isPopular !== undefined) { sets.push('is_popular = ?'); params.push((b.is_popular ?? b.isPopular) ? 1 : 0); }
  if (sets.length) { params.push(id); await db.query(`UPDATE foods SET ${sets.join(', ')} WHERE id = ?`, params); }
  const rows = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [id]);
  await logAudit(req, { action: 'food.patch', entityType: 'foods', entityId: id, newValues: rows[0] });
  return sendSuccess(res, rows[0], 'Food updated');
}));

router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [id]);
  if (!existing[0]) throw ApiError.notFound('Food not found.');
  // soft delete to preserve order history integrity
  await db.query('UPDATE foods SET is_available = 0 WHERE id = ?', [id]);
  await logAudit(req, { action: 'food.deactivate', entityType: 'foods', entityId: id });
  return sendSuccess(res, null, 'Food removed from menu (deactivated).');
}));

module.exports = router;

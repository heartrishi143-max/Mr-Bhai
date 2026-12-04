'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/http');
const { trimStr } = require('../utils/validators');
const { authenticate } = require('../middleware/auth');
const { requireAdmin, requireAdminOrStaff } = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');

const router = express.Router();

function slugify(s) {
  return trimStr(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

router.get('/', asyncHandler(async (req, res) => {
  const activeOnly = req.query.active !== 'false';
  const sql = activeOnly
    ? 'SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order, name'
    : 'SELECT * FROM categories ORDER BY sort_order, name';
  const rows = await db.query(sql);
  return sendSuccess(res, rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = req.params.id;
  const rows = await db.query('SELECT * FROM categories WHERE id = ? OR slug = ? LIMIT 1', [id, id]);
  if (!rows[0]) throw ApiError.notFound('Category not found.');
  const foods = await db.query('SELECT * FROM foods WHERE category_id = ? AND is_available = 1 ORDER BY name', [rows[0].id]);
  return sendSuccess(res, { ...rows[0], foods });
}));

router.post('/', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const name = trimStr(req.body?.name);
  if (!name) throw ApiError.badRequest('Category name is required.');
  const slug = slugify(req.body?.slug || name);
  const [result] = await db.pool.query(
    'INSERT INTO categories (name, slug, description, image_url, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
    [name, slug, trimStr(req.body?.description || ''), req.body?.image_url || req.body?.imageUrl || null, req.body?.is_active === 0 ? 0 : 1, Number(req.body?.sort_order) || 0],
  );
  const rows = await db.query('SELECT * FROM categories WHERE id = ? LIMIT 1', [result.insertId]);
  await logAudit(req, { action: 'category.create', entityType: 'categories', entityId: result.insertId, newValues: rows[0] });
  return sendCreated(res, rows[0], 'Category created');
}));

router.put('/:id', authenticate, requireAdminOrStaff, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM categories WHERE id = ? LIMIT 1', [id]);
  if (!existing[0]) throw ApiError.notFound('Category not found.');
  const b = req.body || {};
  const name = b.name !== undefined ? trimStr(b.name) : existing[0].name;
  const slug = b.slug !== undefined ? slugify(b.slug) : existing[0].slug;
  const description = b.description !== undefined ? trimStr(b.description) : existing[0].description;
  const imageUrl = b.image_url !== undefined || b.imageUrl !== undefined ? (b.image_url ?? b.imageUrl) : existing[0].image_url;
  const isActive = b.is_active !== undefined || b.isActive !== undefined ? ((b.is_active ?? b.isActive) ? 1 : 0) : existing[0].is_active;
  const sortOrder = b.sort_order !== undefined || b.sortOrder !== undefined ? Number(b.sort_order ?? b.sortOrder) || 0 : existing[0].sort_order;

  await db.query('UPDATE categories SET name=?, slug=?, description=?, image_url=?, is_active=?, sort_order=? WHERE id=?',
    [name, slug, description, imageUrl, isActive, sortOrder, id]);
  const rows = await db.query('SELECT * FROM categories WHERE id = ? LIMIT 1', [id]);
  await logAudit(req, { action: 'category.update', entityType: 'categories', entityId: id, oldValues: existing[0], newValues: rows[0] });
  return sendSuccess(res, rows[0], 'Category updated');
}));

router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM categories WHERE id = ? LIMIT 1', [id]);
  if (!existing[0]) throw ApiError.notFound('Category not found.');
  const used = await db.query('SELECT COUNT(*) AS c FROM foods WHERE category_id = ?', [id]);
  if (used[0].c > 0) {
    // soft-delete to preserve foods
    await db.query('UPDATE categories SET is_active = 0 WHERE id = ?', [id]);
    await logAudit(req, { action: 'category.deactivate', entityType: 'categories', entityId: id });
    return sendSuccess(res, null, 'Category has foods; it was deactivated instead of deleted.');
  }
  await db.query('DELETE FROM categories WHERE id = ?', [id]);
  await logAudit(req, { action: 'category.delete', entityType: 'categories', entityId: id });
  return sendSuccess(res, null, 'Category deleted');
}));

module.exports = router;

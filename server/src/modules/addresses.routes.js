'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/http');
const { normalizeSriLankanPhone, canonicalAreaName, isSriLanka, trimStr } = require('../utils/validators');
const { assertSupportedActiveArea, listAreas } = require('../services/deliveryAreaService');
const { authenticate } = require('../middleware/auth');
const { COUNTRY, DELIVERY_UNAVAILABLE_MESSAGE } = require('../config/constants');

const router = express.Router();
router.use(authenticate);

function validateAddress(b, { partial = false } = {}) {
  const out = {};
  if (!partial || b.recipientName !== undefined || b.recipient_name !== undefined) {
    out.recipient_name = trimStr(b.recipientName ?? b.recipient_name ?? '');
    if (!out.recipient_name) throw ApiError.badRequest('Recipient name is required.');
  }
  if (!partial || b.phone !== undefined) {
    out.phone = normalizeSriLankanPhone(b.phone || '');
    if (!out.phone) throw ApiError.badRequest('A valid Sri Lankan phone number is required.');
  }
  if (!partial || b.deliveryArea !== undefined || b.delivery_area !== undefined) {
    const area = canonicalAreaName(b.deliveryArea ?? b.delivery_area ?? '');
    if (!area) throw new ApiError(422, DELIVERY_UNAVAILABLE_MESSAGE, null, 'DELIVERY_AREA_NOT_SUPPORTED');
    out.delivery_area = area;
  }
  if (!partial || b.houseNumber !== undefined || b.house_number !== undefined) {
    out.house_number = trimStr(b.houseNumber ?? b.house_number ?? '');
    if (!out.house_number) throw ApiError.badRequest('House number is required.');
  }
  if (!partial || b.streetName !== undefined || b.street_name !== undefined) {
    out.street_name = trimStr(b.streetName ?? b.street_name ?? '');
    if (!out.street_name) throw ApiError.badRequest('Street name is required.');
  }
  if (!partial || b.town !== undefined || b.city !== undefined) {
    out.town = trimStr(b.town ?? b.city ?? '');
  }
  if (!partial || b.city !== undefined || b.town !== undefined) {
    out.city = trimStr(b.city ?? b.town ?? '');
  }
  if (!partial || b.nearbyLandmark !== undefined || b.nearby_landmark !== undefined) {
    out.nearby_landmark = trimStr(b.nearbyLandmark ?? b.nearby_landmark ?? '');
    if (!out.nearby_landmark) throw ApiError.badRequest('Nearby landmark is required.');
  }
  if (b.deliveryInstructions !== undefined || b.delivery_instructions !== undefined) {
    out.delivery_instructions = trimStr(b.deliveryInstructions ?? b.delivery_instructions ?? '', 500);
  }
  if (b.label !== undefined) out.label = trimStr(b.label) || 'Home';
  if (b.country !== undefined && !isSriLanka(b.country)) throw ApiError.badRequest('Addresses must be in Sri Lanka.');
  return out;
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [req.user.id]);
  return sendSuccess(res, rows);
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = validateAddress(req.body || {});
  // validate area against active DB records
  await assertSupportedActiveArea(data.delivery_area);

  const makeDefault = req.body.isDefault === true || req.body.is_default === 1 || req.body.is_default === true;

  const id = await db.withTransaction(async (conn) => {
    if (makeDefault) await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
    const [countRows] = await conn.query('SELECT COUNT(*) AS c FROM customer_addresses WHERE user_id = ?', [req.user.id]);
    const isDefault = makeDefault || countRows[0].c === 0 ? 1 : 0;
    const [result] = await conn.query(
      `INSERT INTO customer_addresses
        (user_id, label, recipient_name, phone, delivery_area, house_number, street_name, town, city, nearby_landmark, delivery_instructions, country, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, data.label || 'Home', data.recipient_name, data.phone, data.delivery_area,
        data.house_number, data.street_name, data.town || null, data.city || null, data.nearby_landmark,
        data.delivery_instructions || null, COUNTRY, isDefault],
    );
    return result.insertId;
  });

  const rows = await db.query('SELECT * FROM customer_addresses WHERE id = ? LIMIT 1', [id]);
  return sendCreated(res, rows[0], 'Address added');
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM customer_addresses WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
  if (!existing[0]) throw ApiError.notFound('Address not found.');

  const data = validateAddress(req.body || {}, { partial: true });
  if (data.delivery_area) await assertSupportedActiveArea(data.delivery_area);

  const sets = [];
  const params = [];
  for (const [k, v] of Object.entries(data)) { sets.push(`${k} = ?`); params.push(v); }
  if (sets.length) {
    params.push(id, req.user.id);
    await db.query(`UPDATE customer_addresses SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`, params);
  }

  const makeDefault = req.body.isDefault === true || req.body.is_default === 1 || req.body.is_default === true;
  if (makeDefault) {
    await db.withTransaction(async (conn) => {
      await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
      await conn.query('UPDATE customer_addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [id, req.user.id]);
    });
  }

  const rows = await db.query('SELECT * FROM customer_addresses WHERE id = ? LIMIT 1', [id]);
  return sendSuccess(res, rows[0], 'Address updated');
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM customer_addresses WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
  if (!existing[0]) throw ApiError.notFound('Address not found.');
  await db.query('DELETE FROM customer_addresses WHERE id = ? AND user_id = ?', [id, req.user.id]);
  return sendSuccess(res, null, 'Address deleted');
}));

router.post('/:id/default', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await db.query('SELECT * FROM customer_addresses WHERE id = ? AND user_id = ? LIMIT 1', [id, req.user.id]);
  if (!existing[0]) throw ApiError.notFound('Address not found.');
  await db.withTransaction(async (conn) => {
    await conn.query('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);
    await conn.query('UPDATE customer_addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [id, req.user.id]);
  });
  return sendSuccess(res, null, 'Default address set');
}));

module.exports = router;

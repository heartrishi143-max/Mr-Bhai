'use strict';

const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { toMoney, isPositiveInt } = require('../utils/validators');
const { optionalAuthenticate } = require('../middleware/auth');

const router = express.Router();
router.use(optionalAuthenticate);

function sessionIdOf(req) {
  return req.headers['x-session-id'] || req.body?.sessionId || req.query.sessionId || null;
}

async function getOrCreateCart(req) {
  const userId = req.user?.id || null;
  const sessionId = sessionIdOf(req);

  if (userId) {
    const rows = await db.query('SELECT * FROM carts WHERE user_id = ? LIMIT 1', [userId]);
    if (rows[0]) return rows[0];
    const [result] = await db.pool.query('INSERT INTO carts (user_id, session_id) VALUES (?, ?)', [userId, sessionId]);
    return { id: result.insertId, user_id: userId, session_id: sessionId };
  }

  if (!sessionId) throw ApiError.badRequest('Provide x-session-id header for guest cart.');
  const rows = await db.query('SELECT * FROM carts WHERE session_id = ? AND user_id IS NULL LIMIT 1', [sessionId]);
  if (rows[0]) return rows[0];
  const [result] = await db.pool.query('INSERT INTO carts (user_id, session_id) VALUES (NULL, ?)', [sessionId]);
  return { id: result.insertId, user_id: null, session_id: sessionId };
}

async function cartWithItems(cartId) {
  const [cartRows, itemRows] = await Promise.all([
    db.query('SELECT * FROM carts WHERE id = ? LIMIT 1', [cartId]),
    db.query(
      `SELECT ci.*, f.name AS food_name, f.image_url, f.price AS current_price, f.discount_price, f.is_available, f.stock_quantity
       FROM cart_items ci JOIN foods f ON f.id = ci.food_id WHERE ci.cart_id = ? ORDER BY ci.id`,
      [cartId],
    ),
  ]);
  const items = itemRows.map((it) => {
    const unit = it.discount_price != null && Number(it.discount_price) < Number(it.current_price) ? Number(it.discount_price) : Number(it.current_price);
    return { ...it, effective_price: toMoney(unit), line_total: toMoney(unit * it.quantity) };
  });
  const subtotal = toMoney(items.reduce((s, i) => s + i.line_total, 0));
  return { ...cartRows[0], items, subtotal, itemCount: items.reduce((s, i) => s + i.quantity, 0) };
}

router.get('/', asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req);
  return sendSuccess(res, await cartWithItems(cart.id));
}));

router.post('/items', asyncHandler(async (req, res) => {
  const foodId = Number(req.body?.food_id ?? req.body?.foodId);
  const quantity = Number(req.body?.quantity ?? req.body?.qty ?? 1);
  if (!isPositiveInt(foodId)) throw ApiError.badRequest('Valid food_id required.');
  if (!isPositiveInt(quantity)) throw ApiError.badRequest('Quantity must be a positive integer.');

  const food = await db.query('SELECT * FROM foods WHERE id = ? LIMIT 1', [foodId]);
  if (!food[0]) throw ApiError.notFound('Food not found.');
  if (!food[0].is_available) throw ApiError.badRequest('Food is currently unavailable.');

  const cart = await getOrCreateCart(req);
  const unitPrice = food[0].discount_price != null && Number(food[0].discount_price) < Number(food[0].price) ? Number(food[0].discount_price) : Number(food[0].price);

  await db.query(
    `INSERT INTO cart_items (cart_id, food_id, quantity, unit_price) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity), unit_price = VALUES(unit_price)`,
    [cart.id, foodId, quantity, unitPrice],
  );
  await db.query('UPDATE carts SET updated_at = NOW() WHERE id = ?', [cart.id]);
  return sendSuccess(res, await cartWithItems(cart.id), 'Added to cart');
}));

router.put('/items/:foodId', asyncHandler(async (req, res) => {
  const foodId = Number(req.params.foodId);
  const quantity = Number(req.body?.quantity ?? req.body?.qty);
  if (!Number.isInteger(quantity) || quantity < 0) throw ApiError.badRequest('Quantity must be a non-negative integer.');
  const cart = await getOrCreateCart(req);
  if (quantity === 0) {
    await db.query('DELETE FROM cart_items WHERE cart_id = ? AND food_id = ?', [cart.id, foodId]);
  } else {
    await db.query('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND food_id = ?', [quantity, cart.id, foodId]);
  }
  return sendSuccess(res, await cartWithItems(cart.id), 'Cart updated');
}));

router.delete('/items/:foodId', asyncHandler(async (req, res) => {
  const foodId = Number(req.params.foodId);
  const cart = await getOrCreateCart(req);
  await db.query('DELETE FROM cart_items WHERE cart_id = ? AND food_id = ?', [cart.id, foodId]);
  return sendSuccess(res, await cartWithItems(cart.id), 'Item removed');
}));

router.delete('/', asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req);
  await db.query('DELETE FROM cart_items WHERE cart_id = ?', [cart.id]);
  return sendSuccess(res, await cartWithItems(cart.id), 'Cart cleared');
}));

module.exports = router;

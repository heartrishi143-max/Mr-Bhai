'use strict';

const crypto = require('crypto');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const { CURRENCY, PAYMENT_STATUS, ORDER_STATUS } = require('../config/constants');
const env = require('../config/env');
const { emitOrderEvent } = require('../sockets');
const { notifyOrderAudience } = require('./notificationService');

function md5(s) {
  return crypto.createHash('md5').update(s).digest('hex');
}

// ---------------------------------------------------------------------------
// PayHere (Sri Lanka) checkout construction. Currency always LKR. No card data.
// ---------------------------------------------------------------------------
function buildPayHereCheckout(order) {
  const merchantId = env.PAYHERE_MERCHANT_ID;
  const secret = env.PAYHERE_SECRET;
  if (!merchantId || !secret) {
    throw new ApiError(500, 'Online payment is not configured. Please use Cash on Delivery.', null, 'PAYMENT_NOT_CONFIGURED');
  }
  const amount = Number(order.total_amount).toFixed(2);
  const orderId = String(order.order_number || order.id);
  const hash = md5(`${merchantId}${orderId}${amount}${CURRENCY}${md5(secret)}`);

  const checkoutUrl = env.PAYHERE_SANDBOX
    ? 'https://sandbox.payhere.lk/pay/checkout'
    : env.PAYHERE_CHECKOUT_URL;

  return {
    provider: 'PAYHERE',
    checkoutUrl,
    fields: {
      merchant_id: merchantId,
      return_url: env.PAYMENT_SUCCESS_URL,
      cancel_url: env.PAYMENT_CANCEL_URL,
      notify_url: env.PAYMENT_NOTIFY_URL,
      order_id: orderId,
      items: order.order_number,
      currency: CURRENCY,
      amount,
      first_name: (order.customer_name || 'Customer').split(' ')[0],
      last_name: (order.customer_name || '').split(' ').slice(1).join(' '),
      email: order.customer_email || 'customer@arabianfood.lk',
      phone: order.customer_phone || '',
      address: [order.house_number, order.street_name].filter(Boolean).join(', '),
      city: order.city || order.town || order.delivery_area,
      country: 'Sri Lanka',
      hash,
    },
  };
}

// PayHere async notify (POST form). Verify md5sig before marking paid.
async function handlePayHereNotify(body) {
  const merchantId = env.PAYHERE_MERCHANT_ID;
  const secret = env.PAYHERE_SECRET;
  if (!merchantId || !secret) throw new ApiError(500, 'Payment provider not configured.');

  const merchant_id = body.merchant_id;
  const order_id = body.order_id;
  const payhere_amount = body.payhere_amount;
  const payhere_currency = body.payhere_currency;
  const status_code = body.status_code;
  const md5sig = body.md5sig;
  const payment_id = body.payment_id;

  const local = md5(`${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${md5(secret)}`);
  if (!md5sig || local !== String(md5sig).toLowerCase()) {
    throw ApiError.badRequest('Invalid payment signature.');
  }
  if (merchant_id !== merchantId) throw ApiError.badRequest('Merchant mismatch.');
  if (payhere_currency && payhere_currency !== CURRENCY) throw ApiError.badRequest('Currency mismatch.');

  // status_code 2 = success
  if (String(status_code) === '2') {
    await markOrderPaid(order_id, { provider: 'PAYHERE', transactionId: payment_id, gatewayReference: order_id, raw: body });
    return { paid: true };
  }
  await markPaymentFailed(order_id, { provider: 'PAYHERE', raw: body });
  return { paid: false };
}

// Find order by order_number or id.
async function findOrderByKey(key) {
  const rows = await db.query('SELECT * FROM orders WHERE order_number = ? OR id = ? LIMIT 1', [key, key]);
  return rows[0] || null;
}

async function markOrderPaid(orderKey, { provider, transactionId, gatewayReference, raw } = {}) {
  const order = await findOrderByKey(orderKey);
  if (!order) throw ApiError.notFound('Order not found.');

  await db.query(
    `UPDATE payments SET status = ?, provider = COALESCE(?, provider), transaction_id = ?, gateway_reference = ?, gateway_response = ?, paid_at = NOW() WHERE order_id = ?`,
    [PAYMENT_STATUS.PAID, provider || null, transactionId || null, gatewayReference || null, raw ? JSON.stringify(raw) : null, order.id],
  );
  await db.query('UPDATE orders SET payment_status = ? WHERE id = ?', [PAYMENT_STATUS.PAID, order.id]);

  const updated = await db.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [order.id]);
  const full = updated[0];
  emitOrderEvent('order:payment', full);
  await notifyOrderAudience(full, 'payment:paid', 'Payment received', `Payment for order ${full.order_number} received.`);
  return full;
}

async function markPaymentFailed(orderKey, { provider, raw } = {}) {
  const order = await findOrderByKey(orderKey);
  if (!order) throw ApiError.notFound('Order not found.');
  await db.query(
    `UPDATE payments SET status = ?, provider = COALESCE(?, provider), gateway_response = ? WHERE order_id = ?`,
    [PAYMENT_STATUS.FAILED, provider || null, raw ? JSON.stringify(raw) : null, order.id],
  );
  await db.query('UPDATE orders SET payment_status = ? WHERE id = ?', [PAYMENT_STATUS.FAILED, order.id]);
  const updated = await db.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [order.id]);
  emitOrderEvent('order:payment', updated[0]);
  return updated[0];
}

// Sandbox provider (development / testing only). Simulates a successful gateway callback.
async function sandboxConfirm(orderId, user) {
  if (env.isProduction() && env.PAYMENT_PROVIDER !== 'sandbox') {
    throw ApiError.forbidden('Sandbox payments are disabled in production.');
  }
  const order = await db.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
  if (!order[0]) throw ApiError.notFound('Order not found.');
  if (order[0].payment_method !== 'Online Payment') throw ApiError.badRequest('Order is not an online-payment order.');
  // access control enforced in controller
  return markOrderPaid(order[0].order_number, { provider: 'SANDBOX', transactionId: `SBX-${Date.now()}`, raw: { sandbox: true } });
}

module.exports = {
  buildPayHereCheckout,
  handlePayHereNotify,
  markOrderPaid,
  markPaymentFailed,
  sandboxConfirm,
  findOrderByKey,
  ORDER_STATUS,
  md5,
};

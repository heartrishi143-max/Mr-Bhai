'use strict';

const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const {
  COUNTRY,
  CURRENCY,
  ORDER_STATUS,
  ORDER_TRANSITIONS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_PROVIDER,
  DELIVERY_UNAVAILABLE_MESSAGE,
} = require('../config/constants');
const { normalizeSriLankanPhone, canonicalAreaName, isSriLanka, trimStr, toMoney } = require('../utils/validators');
const { generateOrderNumber } = require('../utils/orderNumber');
const { assertSupportedActiveArea } = require('./deliveryAreaService');
const { notify, notifyOrderAudience } = require('./notificationService');
const { emitOrderEvent, emitToRider, getIO } = require('../sockets');
const env = require('../config/env');

// ---------------------------------------------------------------------------
// Coupon validation (server-side). Returns discount amount in LKR.
// ---------------------------------------------------------------------------
async function applyCoupon(conn, code, subtotal, userId) {
  if (!code) return { discount: 0, coupon: null };
  const [couponRows] = await conn.query('SELECT * FROM coupons WHERE code = ? LIMIT 1 FOR UPDATE', [String(code).trim().toUpperCase()]);
  const coupon = couponRows[0];
  if (!coupon) throw ApiError.badRequest('Invalid promo code.');
  if (!coupon.is_active) throw ApiError.badRequest('This promo code is no longer active.');
  const now = new Date();
  if (coupon.starts_at && new Date(coupon.starts_at) > now) throw ApiError.badRequest('This promo code is not active yet.');
  if (coupon.expires_at && new Date(coupon.expires_at) < now) throw ApiError.badRequest('This promo code has expired.');
  if (coupon.min_order_amount != null && subtotal < Number(coupon.min_order_amount)) {
    throw ApiError.badRequest(`Minimum order of LKR ${Number(coupon.min_order_amount).toFixed(2)} required for this promo code.`);
  }
  if (coupon.usage_limit != null && coupon.used_count >= coupon.usage_limit) {
    throw ApiError.badRequest('This promo code has reached its usage limit.');
  }
  if (userId && coupon.per_user_limit != null) {
    const [usedRows] = await conn.query(
      'SELECT COUNT(*) AS c FROM orders WHERE user_id = ? AND coupon_code = ?',
      [userId, coupon.code],
    );
    if (usedRows[0].c >= coupon.per_user_limit) throw ApiError.badRequest('You have already used this promo code.');
  }

  let discount = 0;
  if (coupon.discount_type === 'percentage') {
    discount = (subtotal * Number(coupon.discount_value)) / 100;
    if (coupon.max_discount != null) discount = Math.min(discount, Number(coupon.max_discount));
  } else {
    discount = Number(coupon.discount_value);
  }
  discount = Math.min(toMoney(discount), subtotal);
  return { discount: toMoney(discount), coupon };
}

// ---------------------------------------------------------------------------
// Create an order. Everything is re-validated & recomputed server-side inside
// a transaction. Frontend totals are NEVER trusted.
// ---------------------------------------------------------------------------
async function createOrder(userId, payload, reqMeta = {}) {
  const {
    customerName,
    customerPhone,
    customerEmail,
    deliveryArea,
    houseNumber,
    streetName,
    town,
    city,
    nearbyLandmark,
    deliveryInstructions,
    country,
    paymentMethod,
    couponCode,
    notes,
    items,
  } = payload || {};

  // ---- country restriction ----
  if (!isSriLanka(country)) {
    throw new ApiError(422, 'Mr Bhai operates only in Sri Lanka. International delivery is not accepted.', null, 'COUNTRY_NOT_SUPPORTED');
  }

  // ---- required fields ----
  const name = trimStr(customerName);
  if (!name) throw ApiError.badRequest('Customer name is required.');

  const phone = normalizeSriLankanPhone(customerPhone);
  if (!phone) {
    throw ApiError.badRequest('A valid Sri Lankan phone number is required (e.g. +94 77 123 4567 or 0771234567).', null, 'PHONE_INVALID');
  }

  // ---- delivery area (frontend check mirrored; backend re-checks DB) ----
  const canonicalArea = canonicalAreaName(deliveryArea);
  if (!canonicalArea) {
    throw new ApiError(422, DELIVERY_UNAVAILABLE_MESSAGE, { deliveryArea }, 'DELIVERY_AREA_NOT_SUPPORTED');
  }

  if (!trimStr(houseNumber)) throw ApiError.badRequest('House number is required.');
  if (!trimStr(streetName)) throw ApiError.badRequest('Street name is required.');
  if (!trimStr(town) && !trimStr(city)) throw ApiError.badRequest('Town / city is required.');
  if (!trimStr(nearbyLandmark)) throw ApiError.badRequest('Nearby landmark is required.');

  // ---- payment method ----
  if (paymentMethod !== PAYMENT_METHOD.CASH_ON_DELIVERY) {
    throw ApiError.badRequest('Only Cash on Delivery is available.');
  }

  // ---- items ----
  if (!Array.isArray(items) || items.length === 0) throw ApiError.badRequest('Your cart is empty.');
  const requested = items.map((it) => {
    const foodId = Number(it.food_id ?? it.foodId ?? it.id);
    const quantity = Number(it.quantity ?? it.qty ?? 1);
    if (!Number.isInteger(foodId) || foodId <= 0) throw ApiError.badRequest('Invalid food item in cart.');
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 999) throw ApiError.badRequest('Invalid quantity.');
    return { foodId, quantity };
  });
  // merge duplicates
  const merged = new Map();
  for (const r of requested) merged.set(r.foodId, (merged.get(r.foodId) || 0) + r.quantity);
  const lineItems = [...merged.entries()].map(([foodId, quantity]) => ({ foodId, quantity }));

  return db.withTransaction(async (conn) => {
    // ---- delivery area against active DB record (never trust client) ----
    const area = await assertSupportedActiveArea(canonicalArea, conn);

    // ---- load foods with lock ----
    let subtotal = 0;
    let maxPrep = 0;
    const orderLines = [];
    for (const { foodId, quantity } of lineItems) {
      const [frows] = await conn.query('SELECT * FROM foods WHERE id = ? LIMIT 1 FOR UPDATE', [foodId]);
      const food = frows[0];
      if (!food) throw ApiError.badRequest(`Food item #${foodId} no longer exists.`);
      if (!food.is_available) throw new ApiError(422, `"${food.name}" is currently unavailable.`, { foodId }, 'FOOD_UNAVAILABLE');
      if (food.stock_quantity != null && quantity > food.stock_quantity) {
        throw new ApiError(422, `Only ${food.stock_quantity} of "${food.name}" left in stock.`, { foodId }, 'INSUFFICIENT_STOCK');
      }
      const unitPrice = food.discount_price != null && Number(food.discount_price) < Number(food.price)
        ? toMoney(food.discount_price)
        : toMoney(food.price);
      const lineSubtotal = toMoney(unitPrice * quantity);
      subtotal = toMoney(subtotal + lineSubtotal);
      maxPrep = Math.max(maxPrep, food.preparation_time_minutes || 0);
      orderLines.push({ foodId, foodName: food.name, unitPrice, quantity, lineSubtotal, stock: food.stock_quantity });
    }

    // ---- coupon ----
    const { discount, coupon } = await applyCoupon(conn, couponCode, subtotal, userId);

    // ---- minimum order amount for the area ----
    const minOrder = Number(area.min_order_amount) || 0;
    if (subtotal < minOrder) {
      throw new ApiError(422, `Minimum order amount for ${area.name} is LKR ${minOrder.toFixed(2)}.`, { minOrderAmount: minOrder }, 'MIN_ORDER_NOT_MET');
    }

    // ---- delivery charge from the area record ----
    const deliveryCharge = toMoney(area.delivery_charge);
    const discountAmount = toMoney(discount);
    const taxAmount = 0;
    const totalAmount = toMoney(subtotal - discountAmount + deliveryCharge + taxAmount);

    // ---- estimated delivery ----
    const estimatedMinutes = (area.estimated_minutes || 30) + maxPrep;
    const estimatedDeliveryAt = new Date(Date.now() + estimatedMinutes * 60 * 1000);

    // ---- payment provider ----
    const paymentProvider = paymentMethod === PAYMENT_METHOD.CASH_ON_DELIVERY
      ? PAYMENT_PROVIDER.COD
      : (env.PAYMENT_PROVIDER === 'payhere' ? PAYMENT_PROVIDER.PAYHERE : PAYMENT_PROVIDER.SANDBOX);

    // ---- unique order number ----
    let orderNumber;
    let insertId;
    const orderValues = [
      userId || null,
      name,
      phone,
      customerEmail ? trimStr(customerEmail).toLowerCase() : null,
      area.name,
      trimStr(houseNumber),
      trimStr(streetName),
      trimStr(town || city),
      trimStr(city || town || area.name),
      trimStr(nearbyLandmark),
      trimStr(deliveryInstructions, 500),
      COUNTRY,
      subtotal,
      discountAmount,
      deliveryCharge,
      taxAmount,
      totalAmount,
      CURRENCY,
      ORDER_STATUS.ORDER_PLACED,
      paymentMethod,
      PAYMENT_STATUS.PENDING,
      coupon ? coupon.code : null,
      estimatedDeliveryAt,
      trimStr(notes, 500),
    ];

    // retry on rare order_number collision
    for (let attempt = 0; attempt < 5; attempt += 1) {
      orderNumber = generateOrderNumber();
      try {
        const [result] = await conn.query(
          `INSERT INTO orders
            (order_number, user_id, customer_name, customer_phone, customer_email,
             delivery_area, house_number, street_name, town, city, nearby_landmark, delivery_instructions,
             country, subtotal, discount_amount, delivery_charge, tax_amount, total_amount, currency,
             status, payment_method, payment_status, coupon_code, estimated_delivery_at, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderNumber, ...orderValues],
        );
        insertId = result.insertId;
        break;
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY' && attempt < 4) continue;
        throw err;
      }
    }

    // ---- order items (snapshot) ----
    for (const line of orderLines) {
      await conn.query(
        `INSERT INTO order_items (order_id, food_id, food_name, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [insertId, line.foodId, line.foodName, line.unitPrice, line.quantity, line.lineSubtotal],
      );
      // ---- inventory ----
      if (line.stock != null) {
        await conn.query('UPDATE foods SET stock_quantity = stock_quantity - ? WHERE id = ?', [line.quantity, line.foodId]);
      }
    }

    // ---- coupon usage ----
    if (coupon) {
      await conn.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [coupon.id]);
    }

    // ---- payment row (NO card data ever stored) ----
    await conn.query(
      `INSERT INTO payments (order_id, user_id, payment_method, provider, amount, currency, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [insertId, userId || null, paymentMethod, paymentProvider, totalAmount, CURRENCY, PAYMENT_STATUS.PENDING],
    );

    return { orderId: insertId, orderNumber, paymentProvider, totalAmount, currency: CURRENCY };
  }).then(async (created) => {
    const order = await getOrderById(created.orderId);

    await notifyOrderAudience(order, 'order:created', `New order ${order.order_number}`,
      `Order ${order.order_number} placed. Total LKR ${Number(order.total_amount).toFixed(2)}.`);
    await notify({
      userId: userId || null,
      type: 'order:status',
      title: 'Order Placed',
      message: `Your order ${order.order_number} has been placed successfully.`,
      data: { orderId: order.id, orderNumber: order.order_number },
    });

    emitOrderEvent('order:created', order);
    emitOrderEvent('order:status', order);

    // payment info for online gateway checkout
    let payment = null;
    if (paymentMethod === PAYMENT_METHOD.ONLINE_PAYMENT) {
      payment = await buildOnlinePayment(order, created.paymentProvider);
    }

    return { order, payment };
  });
}

// Build provider checkout payload for online payment.
async function buildOnlinePayment(order, provider) {
  if (provider === PAYMENT_PROVIDER.PAYHERE) {
    const { buildPayHereCheckout } = require('./paymentService');
    return buildPayHereCheckout(order);
  }
  // sandbox: return a client-safe simulated checkout
  return {
    provider: PAYMENT_PROVIDER.SANDBOX,
    orderId: order.id,
    orderNumber: order.order_number,
    amount: Number(order.total_amount).toFixed(2),
    currency: CURRENCY,
    message: 'Sandbox online payment. No real money is processed. Confirm to mark paid.',
  };
}

async function runOn(q, sql, params) {
  const ex = q || db;
  if (ex === db) return db.query(sql, params);
  const [rows] = await ex.query(sql, params);
  return rows;
}

async function getOrderById(id, conn = null) {
  const orders = await runOn(conn, 'SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
  const order = orders[0];
  if (!order) return null;
  const items = await runOn(conn, 'SELECT * FROM order_items WHERE order_id = ? ORDER BY id', [id]);
  const payments = await runOn(conn, 'SELECT id, order_id, payment_method, provider, amount, currency, status, transaction_id, paid_at, created_at FROM payments WHERE order_id = ? ORDER BY id', [id]);
  const assignments = await runOn(conn, 'SELECT * FROM delivery_assignments WHERE order_id = ? ORDER BY id DESC', [id]);
  return { ...order, items, payments, assignments };
}

// ---------------------------------------------------------------------------
// Order status transitions
// ---------------------------------------------------------------------------
function assertTransition(from, to) {
  if (!ORDER_TRANSITIONS[from]) throw ApiError.badRequest(`Unknown current status "${from}".`);
  if (!ORDER_TRANSITIONS[from].includes(to)) {
    throw new ApiError(409, `Cannot move order from "${from}" to "${to}".`, { from, to }, 'INVALID_TRANSITION');
  }
}

async function changeOrderStatus(orderId, newStatus, { actor = null, note = null } = {}) {
  if (!Object.values(ORDER_STATUS).includes(newStatus)) throw ApiError.badRequest(`Invalid status "${newStatus}".`);

  const order = await getOrderById(orderId);
  if (!order) throw ApiError.notFound('Order not found.');
  if (order.status === newStatus) return order;
  assertTransition(order.status, newStatus);

  const timestamps = [];
  if (newStatus === ORDER_STATUS.OUT_FOR_DELIVERY) timestamps.push('out_for_delivery_at = NOW()');
  if (newStatus === ORDER_STATUS.DELIVERED) timestamps.push('delivered_at = NOW()');
  if (newStatus === ORDER_STATUS.CANCELLED) timestamps.push('cancelled_at = NOW()');

  await db.query(
    `UPDATE orders SET status = ? ${timestamps.length ? ', ' + timestamps.join(', ') : ''} WHERE id = ?`,
    [newStatus, orderId],
  );

  // record status history
  try {
    await db.query(
      'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)',
      [orderId, newStatus, note || null, actor || null],
    );
  } catch (_) { /* table may not exist in minimal installs */ }

  // Cash on Delivery: mark paid when delivered. Online cancellation -> refund flag.
  if (newStatus === ORDER_STATUS.DELIVERED && order.payment_method === PAYMENT_METHOD.CASH_ON_DELIVERY) {
    await db.query('UPDATE orders SET payment_status = ? WHERE id = ?', [PAYMENT_STATUS.PAID, orderId]);
    await db.query('UPDATE payments SET status = ?, paid_at = NOW() WHERE order_id = ?', [PAYMENT_STATUS.PAID, orderId]);
  }
  if (newStatus === ORDER_STATUS.CANCELLED) {
    // restock
    const items = order.items || [];
    for (const it of items) {
      await db.query('UPDATE foods SET stock_quantity = stock_quantity + ? WHERE id = ? AND stock_quantity IS NOT NULL', [it.quantity, it.food_id]);
    }
    if (order.payment_status === PAYMENT_STATUS.PAID) {
      await db.query('UPDATE orders SET payment_status = ? WHERE id = ?', [PAYMENT_STATUS.REFUNDED, orderId]);
      await db.query('UPDATE payments SET status = ? WHERE order_id = ?', [PAYMENT_STATUS.REFUNDED, orderId]);
    }
  }

  const updated = await getOrderById(orderId);

  const titles = {
    [ORDER_STATUS.ORDER_CONFIRMED]: 'Order Confirmed',
    [ORDER_STATUS.PREPARING_FOOD]: 'Preparing Food',
    [ORDER_STATUS.READY_FOR_PICKUP]: 'Ready for Pickup',
    [ORDER_STATUS.OUT_FOR_DELIVERY]: 'Out for Delivery',
    [ORDER_STATUS.DELIVERED]: 'Delivered',
    [ORDER_STATUS.CANCELLED]: 'Cancelled',
  };
  await notifyOrderAudience(updated, 'order:status',
    titles[newStatus] || newStatus,
    `Order ${updated.order_number} is now "${newStatus}".${note ? ' ' + note : ''}`);

  emitOrderEvent('order:status', updated);
  emitOrderEvent('order:updated', updated);
  return updated;
}

// ---------------------------------------------------------------------------
// Rider assignment
// ---------------------------------------------------------------------------
async function assignRider(orderId, riderId, assignedBy = null, notes = null) {
  const order = await getOrderById(orderId);
  if (!order) throw ApiError.notFound('Order not found.');
  const riders = await db.query('SELECT * FROM delivery_riders WHERE id = ? LIMIT 1', [riderId]);
  const rider = riders[0];
  if (!rider) throw ApiError.notFound('Delivery rider not found.');
  if (!rider.is_active) throw ApiError.badRequest('Rider is not active.');

  await db.query(
    `INSERT INTO delivery_assignments (order_id, rider_id, assigned_by, status, assigned_at, notes)
     VALUES (?, ?, ?, 'Assigned', NOW(), ?)
     ON DUPLICATE KEY UPDATE rider_id = VALUES(rider_id), assigned_by = VALUES(assigned_by),
       status = 'Assigned', assigned_at = NOW(), accepted_at = NULL, delivered_at = NULL, notes = VALUES(notes)`,
    [orderId, riderId, assignedBy, notes || null],
  );

  const updated = await getOrderById(orderId);
  emitOrderEvent('order:assigned', updated);
  if (rider.user_id) {
    emitToRider(rider.user_id, 'delivery:assigned', updated);
    await notify({
      userId: rider.user_id,
      type: 'delivery:assigned',
      title: 'New delivery assigned',
      message: `Order ${updated.order_number} has been assigned to you.`,
      data: { orderId: updated.id, orderNumber: updated.order_number },
    });
  }
  return updated;
}

async function riderAccept(orderId, riderUserId) {
  const rider = await db.query('SELECT * FROM delivery_riders WHERE user_id = ? LIMIT 1', [riderUserId]);
  if (!rider[0]) throw ApiError.forbidden('No rider profile for this account.');
  const assigned = await db.query(
    'SELECT * FROM delivery_assignments WHERE order_id = ? AND rider_id = ? ORDER BY id DESC LIMIT 1',
    [orderId, rider[0].id],
  );
  if (!assigned[0]) throw ApiError.forbidden('This order is not assigned to you.');

  await db.query(
    `UPDATE delivery_assignments SET status = 'Accepted', accepted_at = NOW() WHERE order_id = ? AND rider_id = ?`,
    [orderId, rider[0].id],
  );
  const updated = await getOrderById(orderId);
  emitOrderEvent('order:assignment-updated', updated);
  emitToRider(riderUserId, 'delivery:accepted', updated);
  return updated;
}

async function riderUpdateStatus(orderId, riderUserId, newStatus, note = null) {
  const rider = await db.query('SELECT * FROM delivery_riders WHERE user_id = ? LIMIT 1', [riderUserId]);
  if (!rider[0]) throw ApiError.forbidden('No rider profile for this account.');
  const assigned = await db.query(
    'SELECT * FROM delivery_assignments WHERE order_id = ? AND rider_id = ? ORDER BY id DESC LIMIT 1',
    [orderId, rider[0].id],
  );
  if (!assigned[0]) throw ApiError.forbidden('This order is not assigned to you.');

  // Riders may only move orders to Out for Delivery or Delivered.
  if (![ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED].includes(newStatus)) {
    throw ApiError.forbidden('Riders may only set "Out for Delivery" or "Delivered".');
  }

  if (newStatus === ORDER_STATUS.DELIVERED) {
    await db.query(
      `UPDATE delivery_assignments SET status = 'Delivered', delivered_at = NOW() WHERE order_id = ? AND rider_id = ?`,
      [orderId, rider[0].id],
    );
  } else {
    await db.query(
      `UPDATE delivery_assignments SET status = 'Out for Delivery' WHERE order_id = ? AND rider_id = ?`,
      [orderId, rider[0].id],
    );
  }

  return changeOrderStatus(orderId, newStatus, { actor: riderUserId, note });
}

module.exports = {
  createOrder,
  getOrderById,
  changeOrderStatus,
  assignRider,
  riderAccept,
  riderUpdateStatus,
  applyCoupon,
};

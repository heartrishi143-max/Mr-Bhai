'use strict';

const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt');
const env = require('../config/env');
const db = require('../config/db');

let io = null;

const validCoord = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
const accuracyOf = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

async function saveLocation({ orderId, userId, kind, lat, lng, accuracy }) {
  await db.query(
    'INSERT INTO delivery_locations (order_id, user_id, kind, latitude, longitude, accuracy) VALUES (?, ?, ?, ?, ?, ?)',
    [orderId, userId || null, kind, lat, lng, accuracy],
  );
}

function initSockets(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Optional auth: token in handshake.auth.token. Unauthenticated sockets may still
  // watch public order rooms if they know the order number, but we tag them.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (token) {
        const payload = verifyAccessToken(token);
        socket.user = payload;
      }
    } catch (_) {
      socket.user = null;
    }
    return next();
  });

  io.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.sub}`);
      if (['admin', 'staff'].includes(socket.user.role)) socket.join('admins');
      if (socket.user.role === 'rider') socket.join(`rider:${socket.user.sub}`);
    }

    // Track a specific order (public order number or id).
    socket.on('order:subscribe', (orderKey) => {
      if (orderKey) socket.join(`order:${orderKey}`);
    });
    socket.on('order:unsubscribe', (orderKey) => {
      if (orderKey) socket.leave(`order:${orderKey}`);
    });
    socket.on('notifications:subscribe', () => {
      if (socket.user) socket.join(`user:${socket.user.sub}`);
    });

    // Rider -> customer: live rider position for an assigned order.
    socket.on('rider:location', async (payload) => {
      if (!socket.user || socket.user.role !== 'rider') return;
      const orderId = Number(payload?.orderId);
      const lat = Number(payload?.lat);
      const lng = Number(payload?.lng);
      if (!Number.isInteger(orderId) || orderId <= 0 || !validCoord(lat, lng)) return;
      try {
        const riders = await db.query('SELECT id FROM delivery_riders WHERE user_id = ? LIMIT 1', [socket.user.sub]);
        if (!riders[0]) return;
        const assigned = await db.query(
          'SELECT id FROM delivery_assignments WHERE order_id = ? AND rider_id = ? LIMIT 1',
          [orderId, riders[0].id],
        );
        if (!assigned[0]) return;
        await saveLocation({ orderId, userId: socket.user.sub, kind: 'rider', lat, lng, accuracy: accuracyOf(payload?.accuracy) });
        const rows = await db.query('SELECT id, order_number, user_id FROM orders WHERE id = ? LIMIT 1', [orderId]);
        if (!rows[0]) return;
        const data = {
          kind: 'rider', orderId, orderNumber: rows[0].order_number,
          lat, lng, accuracy: accuracyOf(payload?.accuracy), at: new Date().toISOString(),
        };
        io.to(`order:${orderId}`).emit('delivery:location', data);
        io.to(`order:${rows[0].order_number}`).emit('delivery:location', data);
        if (rows[0].user_id) io.to(`user:${rows[0].user_id}`).emit('delivery:location', data);
        io.to('admins').emit('delivery:location', data);
      } catch (_) { /* malformed payloads are ignored */ }
    });

    // Customer -> assigned rider: customer's live position (helps find the house).
    socket.on('customer:location', async (payload) => {
      if (!socket.user) return;
      const key = String(payload?.orderKey || payload?.orderId || '').trim();
      const lat = Number(payload?.lat);
      const lng = Number(payload?.lng);
      if (!key || !validCoord(lat, lng)) return;
      try {
        const numericKey = /^\d+$/.test(key) ? Number(key) : 0;
        const rows = numericKey
          ? await db.query('SELECT id, order_number, user_id FROM orders WHERE id = ? LIMIT 1', [numericKey])
          : await db.query('SELECT id, order_number, user_id FROM orders WHERE order_number = ? LIMIT 1', [key]);
        const order = rows[0];
        if (!order) return;
        const allowed = ['admin', 'staff'].includes(socket.user.role) || String(order.user_id) === String(socket.user.sub);
        if (!allowed) return;
        await saveLocation({ orderId: order.id, userId: socket.user.sub, kind: 'customer', lat, lng, accuracy: accuracyOf(payload?.accuracy) });
        const data = {
          kind: 'customer', orderId: order.id, orderNumber: order.order_number,
          lat, lng, accuracy: accuracyOf(payload?.accuracy), at: new Date().toISOString(),
        };
        io.to(`order:${order.id}`).emit('customer:location', data);
        io.to(`order:${order.order_number}`).emit('customer:location', data);
        const riders = await db.query(
          'SELECT r.user_id AS rider_user_id FROM delivery_assignments a JOIN delivery_riders r ON r.id = a.rider_id WHERE a.order_id = ? LIMIT 1',
          [order.id],
        );
        if (riders[0]?.rider_user_id) {
          io.to(`rider:${riders[0].rider_user_id}`).emit('customer:location', data);
          io.to(`user:${riders[0].rider_user_id}`).emit('customer:location', data);
        }
      } catch (_) { /* malformed payloads are ignored */ }
    });
  });

  return io;
}

function getIO() {
  return io;
}

// Emit order lifecycle events to everyone interested.
function emitOrderEvent(event, order) {
  if (!io || !order) return;
  const payload = order;
  if (order.id != null) io.to(`order:${order.id}`).emit(event, payload);
  if (order.order_number) io.to(`order:${order.order_number}`).emit(event, payload);
  if (order.user_id) io.to(`user:${order.user_id}`).emit(event, payload);
  io.to('admins').emit(event, payload);
}

function emitToRider(riderUserId, event, payload) {
  if (!io || riderUserId == null) return;
  io.to(`rider:${riderUserId}`).emit(event, payload);
  io.to(`user:${riderUserId}`).emit(event, payload);
}

module.exports = { initSockets, getIO, emitOrderEvent, emitToRider };

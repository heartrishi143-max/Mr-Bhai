'use strict';

const db = require('../config/db');
const { getIO } = require('../sockets');

// Create a persisted notification + push it in real time.
async function notify({ userId = null, type, title, message, data = null }) {
  try {
    const [result] = await db.pool.query(
      'INSERT INTO notifications (user_id, type, title, message, data) VALUES (?, ?, ?, ?, ?)',
      [userId, type, title, message, data ? JSON.stringify(data) : null],
    );
    const notification = {
      id: result.insertId,
      user_id: userId,
      type,
      title,
      message,
      data,
      is_read: 0,
      created_at: new Date().toISOString(),
    };
    const io = getIO();
    if (io) {
      if (userId) io.to(`user:${userId}`).emit('notification', notification);
      io.to('admins').emit('notification', notification);
      if (type.startsWith('order')) io.to('admins').emit('order:notification', notification);
    }
    return notification;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('notify failed', err.message);
    return null;
  }
}

async function notifyOrderAudience(order, type, title, message) {
  await notify({ userId: order.user_id || null, type, title, message, data: { orderId: order.id, orderNumber: order.order_number } });
  // Admins are notified via the 'admins' room inside notify().
}

module.exports = { notify, notifyOrderAudience };

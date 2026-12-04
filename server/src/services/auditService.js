'use strict';

const db = require('../config/db');

// Record an admin/user action into audit_logs. Never throws (audit must not break main flow).
async function logAudit(reqOrUser, { action, entityType, entityId, oldValues, newValues }) {
  try {
    const user = reqOrUser && reqOrUser.user ? reqOrUser.user : reqOrUser;
    const ip = reqOrUser && reqOrUser.ip ? reqOrUser.ip : null;
    const ua = reqOrUser && reqOrUser.headers ? reqOrUser.headers['user-agent'] : null;
    await db.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user && user.id ? user.id : null,
        action,
        entityType || null,
        entityId != null ? String(entityId) : null,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ip,
        ua ? String(ua).slice(0, 255) : null,
      ],
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('audit log failed', err.message);
  }
}

module.exports = { logAudit };

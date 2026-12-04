'use strict';

const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../utils/jwt');
const db = require('../config/db');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (req.headers['x-access-token']) return String(req.headers['x-access-token']).trim();
  return null;
}

// Requires a valid JWT. Loads fresh user state from DB.
async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw ApiError.unauthorized('Authentication token required');

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (_) {
      throw ApiError.unauthorized('Invalid or expired token');
    }

    const rows = await db.query(
      'SELECT id, name, email, phone, role, is_active FROM users WHERE id = ? LIMIT 1',
      [payload.sub],
    );
    const user = rows[0];
    if (!user) throw ApiError.unauthorized('Account no longer exists');
    if (!user.is_active) throw ApiError.forbidden('Account is disabled');

    req.user = user;
    req.auth = payload;
    return next();
  } catch (err) {
    return next(err);
  }
}

// Optional authentication: attaches req.user if a valid token is present, never rejects.
async function optionalAuthenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = verifyAccessToken(token);
    const rows = await db.query(
      'SELECT id, name, email, phone, role, is_active FROM users WHERE id = ? LIMIT 1',
      [payload.sub],
    );
    if (rows[0] && rows[0].is_active) req.user = rows[0];
    return next();
  } catch (_) {
    return next();
  }
}

module.exports = { authenticate, optionalAuthenticate, extractToken };

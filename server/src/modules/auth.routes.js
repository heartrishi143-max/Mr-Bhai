'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/http');
const { hashPassword, verifyPassword } = require('../utils/password');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { randomToken, hashToken } = require('../utils/orderNumber');
const { normalizeSriLankanPhone, canonicalAreaName, isSriLanka, isStrongPassword, isEmail, trimStr } = require('../utils/validators');
const { assertSupportedActiveArea } = require('../services/deliveryAreaService');
const { logAudit } = require('../services/auditService');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { COUNTRY, ROLES, DELIVERY_UNAVAILABLE_MESSAGE } = require('../config/constants');
const env = require('../config/env');
const { sendEmail } = require('../services/emailService');

const router = express.Router();

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    is_active: u.is_active,
    avatar_url: u.avatar_url || null,
    created_at: u.created_at,
  };
}

async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const tokenId = randomToken(16);
  const refreshToken = signRefreshToken(user, tokenId);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.query(
    'INSERT INTO refresh_tokens (user_id, token_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
    [user.id, tokenId, hashToken(refreshToken), expiresAt],
  );
  return { accessToken, refreshToken, tokenType: 'Bearer', expiresIn: env.JWT_ACCESS_EXPIRES_IN };
}

async function recordLoginAttempt(identifier, ip, success) {
  try {
    await db.query('INSERT INTO login_attempts (identifier, ip_address, success) VALUES (?, ?, ?)', [identifier, ip || null, success ? 1 : 0]);
  } catch (_) { /* ignore */ }
}

// --------------------------------------------------------------------------
// REGISTER (customer). Delivery area required + address fields.
// --------------------------------------------------------------------------
router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = trimStr(b.name);
  const email = b.email ? trimStr(b.email).toLowerCase() : null;
  const phone = normalizeSriLankanPhone(b.phone || '');
  const password = b.password;

  if (!name) throw ApiError.badRequest('Name is required.');
  if (email && !isEmail(email)) throw ApiError.badRequest('Invalid email address.');
  if (!phone) throw ApiError.badRequest('A valid Sri Lankan phone number is required (e.g. +94 77 123 4567 or 0771234567).');
  if (!isStrongPassword(password)) throw ApiError.badRequest('Password must be at least 8 characters and contain a letter and a number.');

  // Sri Lanka only.
  if (!isSriLanka(b.country)) throw ApiError.badRequest('Mr Bhai operates only in Sri Lanka.');

  // delivery area during registration
  const areaName = canonicalAreaName(b.deliveryArea || b.delivery_area || '');
  if (!areaName) throw new ApiError(422, DELIVERY_UNAVAILABLE_MESSAGE, null, 'DELIVERY_AREA_NOT_SUPPORTED');

  // address fields (a default address is created)
  const houseNumber = trimStr(b.houseNumber || b.house_number || '');
  const streetName = trimStr(b.streetName || b.street_name || '');
  const town = trimStr(b.town || b.city || '');
  const nearbyLandmark = trimStr(b.nearbyLandmark || b.nearby_landmark || '');
  const hasAddress = houseNumber || streetName || town || nearbyLandmark;
  if (hasAddress) {
    // if any address field given, require area validation; require core fields
    if (!houseNumber) throw ApiError.badRequest('House number is required.');
    if (!streetName) throw ApiError.badRequest('Street name is required.');
    if (!nearbyLandmark) throw ApiError.badRequest('Nearby landmark is required.');
  }

  // validate area is active in DB
  const area = await assertSupportedActiveArea(areaName);

  // uniqueness
  const existing = await db.query('SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1', [email, phone]);
  if (existing.length) throw ApiError.conflict('An account with this email or phone already exists.');

  const passwordHash = await hashPassword(password);

  const user = await db.withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO users (name, email, phone, password_hash, role, country, is_active)
       VALUES (?, ?, ?, ?, 'customer', ?, 1)`,
      [name, email, phone, passwordHash, COUNTRY],
    );
    const userId = result.insertId;

    // Default address is only created when the customer supplied one. The address
    // table requires house number, street and landmark, so inserting NULLs here
    // would fail with ER_BAD_NULL_ERROR.
    if (hasAddress) {
      await conn.query(
        `INSERT INTO customer_addresses
          (user_id, label, recipient_name, phone, delivery_area, house_number, street_name, town, city, nearby_landmark, delivery_instructions, country, is_default)
         VALUES (?, 'Home', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          userId, name, phone, area.name,
          houseNumber, streetName, town || null, town || null, nearbyLandmark,
          trimStr(b.deliveryInstructions || b.delivery_instructions || '') || null, COUNTRY,
        ],
      );
    }

    const [rows] = await conn.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
    return rows[0];
  });

  await logAudit(req, { action: 'user.register', entityType: 'users', entityId: user.id });
  const tokens = await issueTokens(user);
  return sendCreated(res, { user: publicUser(user), ...tokens, deliveryArea: area.name }, 'Registration successful');
}));

// --------------------------------------------------------------------------
// LOGIN
// --------------------------------------------------------------------------
router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const { password } = req.body || {};
  const identifier = trimStr(req.body?.email || req.body?.phone || req.body?.identifier || '').toLowerCase();
  if (!identifier || !password) throw ApiError.badRequest('Email/phone and password are required.');

  // match email OR phone. Sri Lankan phone normalized.
  const normalizedPhone = normalizeSriLankanPhone(identifier);
  const rows = await db.query(
    'SELECT * FROM users WHERE email = ? OR phone = ? OR phone = ? LIMIT 1',
    [identifier, identifier, normalizedPhone || identifier],
  );
  const user = rows[0];

  const ip = req.ip;

  if (!user) {
    await recordLoginAttempt(identifier, ip, false);
    throw ApiError.unauthorized('Invalid credentials.');
  }
  if (!user.is_active) throw ApiError.forbidden('Account is disabled.');

  // lockout
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new ApiError(429, `Account temporarily locked. Try again after ${new Date(user.locked_until).toLocaleTimeString()}.`, null, 'ACCOUNT_LOCKED');
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    await recordLoginAttempt(identifier, ip, false);
    const attempts = (user.failed_login_attempts || 0) + 1;
    const lockedUntil = attempts >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null;
    await db.query('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?', [attempts, lockedUntil, user.id]);
    throw ApiError.unauthorized('Invalid credentials.');
  }

  await recordLoginAttempt(identifier, ip, true);
  await db.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?', [user.id]);
  await logAudit(req, { action: 'user.login', entityType: 'users', entityId: user.id });

  const tokens = await issueTokens(user);
  return sendSuccess(res, { user: publicUser(user), ...tokens }, 'Login successful');
}));

// --------------------------------------------------------------------------
// REFRESH
// --------------------------------------------------------------------------
router.post('/refresh', asyncHandler(async (req, res) => {
  const refreshToken = req.body?.refreshToken || req.body?.refresh_token;
  if (!refreshToken) throw ApiError.unauthorized('Refresh token required.');

  let payload;
  try { payload = verifyRefreshToken(refreshToken); } catch { throw ApiError.unauthorized('Invalid refresh token.'); }

  const rows = await db.query(
    'SELECT * FROM refresh_tokens WHERE user_id = ? AND token_id = ? AND revoked = 0 AND expires_at > NOW() LIMIT 1',
    [payload.sub, payload.tid],
  );
  const stored = rows[0];
  if (!stored || stored.token_hash !== hashToken(refreshToken)) throw ApiError.unauthorized('Invalid refresh token.');

  const userRows = await db.query('SELECT * FROM users WHERE id = ? AND is_active = 1 LIMIT 1', [payload.sub]);
  const user = userRows[0];
  if (!user) throw ApiError.unauthorized();

  // rotate
  await db.query('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?', [stored.id]);
  const tokens = await issueTokens(user);
  return sendSuccess(res, { user: publicUser(user), ...tokens }, 'Token refreshed');
}));

// --------------------------------------------------------------------------
// LOGOUT
// --------------------------------------------------------------------------
router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  const refreshToken = req.body?.refreshToken || req.body?.refresh_token;
  if (refreshToken) {
    await db.query('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?', [hashToken(refreshToken)]);
  } else {
    await db.query('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?', [req.user.id]);
  }
  await logAudit(req, { action: 'user.logout', entityType: 'users', entityId: req.user.id });
  return sendSuccess(res, null, 'Logged out');
}));

// --------------------------------------------------------------------------
// CURRENT USER
// --------------------------------------------------------------------------
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  const addresses = await db.query('SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [req.user.id]);
  return sendSuccess(res, { user: publicUser(rows[0]), addresses });
}));

// --------------------------------------------------------------------------
// UPDATE PROFILE / PHONE
// --------------------------------------------------------------------------
router.put('/me', authenticate, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = b.name !== undefined ? trimStr(b.name) : undefined;
  const email = b.email !== undefined ? (b.email ? trimStr(b.email).toLowerCase() : null) : undefined;
  const phone = b.phone !== undefined ? normalizeSriLankanPhone(b.phone || '') : undefined;

  if (name !== undefined && !name) throw ApiError.badRequest('Name cannot be empty.');
  if (email !== undefined && email && !isEmail(email)) throw ApiError.badRequest('Invalid email.');
  if (b.phone !== undefined && !phone) throw ApiError.badRequest('A valid Sri Lankan phone number is required.');

  if (email) {
    const dup = await db.query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [email, req.user.id]);
    if (dup.length) throw ApiError.conflict('Email already in use.');
  }
  if (phone) {
    const dup = await db.query('SELECT id FROM users WHERE phone = ? AND id <> ? LIMIT 1', [phone, req.user.id]);
    if (dup.length) throw ApiError.conflict('Phone number already in use.');
  }

  const sets = [];
  const params = [];
  if (name !== undefined) { sets.push('name = ?'); params.push(name); }
  if (email !== undefined) { sets.push('email = ?'); params.push(email); }
  if (phone !== undefined) { sets.push('phone = ?'); params.push(phone); }
  if (sets.length) {
    params.push(req.user.id);
    await db.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
  }

  const rows = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  await logAudit(req, { action: 'user.update_profile', entityType: 'users', entityId: req.user.id });
  return sendSuccess(res, { user: publicUser(rows[0]) }, 'Profile updated');
}));

// --------------------------------------------------------------------------
// PROFILE PHOTO (JPG / PNG / WebP, max 2 MB, stored on disk — never in DB)
// --------------------------------------------------------------------------
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'avatars');
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

router.post('/avatar', authenticate, asyncHandler(async (req, res) => {
  const raw = req.body?.avatar;
  const userId = req.user.id;
  const rows = await db.query('SELECT avatar_url FROM users WHERE id = ? LIMIT 1', [userId]);
  const old = rows[0]?.avatar_url || null;

  if (raw === null || raw === '' || raw === 'null') {
    await db.query('UPDATE users SET avatar_url = NULL WHERE id = ?', [userId]);
    if (old && old.startsWith('/uploads/avatars/')) {
      await fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(old))).catch(() => {});
    }
    await logAudit(req, { action: 'user.avatar_remove', entityType: 'users', entityId: userId });
    return sendSuccess(res, { avatarUrl: null }, 'Profile photo removed');
  }

  const match = typeof raw === 'string' && raw.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) throw ApiError.badRequest('Choose a JPG, PNG or WebP image.');
  const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (!buffer.length || buffer.length > AVATAR_MAX_BYTES) throw ApiError.badRequest('Image must be smaller than 2 MB.');

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const filename = `user-${userId}-${Date.now()}.${ext}`;
  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.promises.writeFile(path.join(UPLOAD_DIR, filename), buffer);
  const avatarUrl = `/uploads/avatars/${filename}`;
  await db.query('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, userId]);
  if (old && old.startsWith('/uploads/avatars/')) {
    const oldName = path.basename(old);
    if (oldName !== filename) await fs.promises.unlink(path.join(UPLOAD_DIR, oldName)).catch(() => {});
  }
  await logAudit(req, { action: 'user.avatar_update', entityType: 'users', entityId: userId });
  return sendSuccess(res, { avatarUrl }, 'Profile photo updated');
}));

// --------------------------------------------------------------------------
// CHANGE PASSWORD
// --------------------------------------------------------------------------
router.post('/change-password', authenticate, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) throw ApiError.badRequest('Current and new password are required.');
  if (!isStrongPassword(newPassword)) throw ApiError.badRequest('New password must be at least 8 characters with a letter and a number.');

  const rows = await db.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  const ok = await verifyPassword(currentPassword, rows[0]?.password_hash);
  if (!ok) throw ApiError.unauthorized('Current password is incorrect.');

  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(newPassword), req.user.id]);
  await db.query('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?', [req.user.id]);
  return sendSuccess(res, null, 'Password changed');
}));

// --------------------------------------------------------------------------
// FORGOT PASSWORD
// --------------------------------------------------------------------------
router.post('/forgot-password', authLimiter, asyncHandler(async (req, res) => {
  const identifier = trimStr(req.body?.email || req.body?.phone || req.body?.identifier || '').toLowerCase();
  if (!identifier) throw ApiError.badRequest('Email or phone is required.');

  const normalizedPhone = normalizeSriLankanPhone(identifier);
  const rows = await db.query('SELECT * FROM users WHERE email = ? OR phone = ? OR phone = ? LIMIT 1', [identifier, identifier, normalizedPhone || identifier]);
  const user = rows[0];

  // Always respond success to avoid account enumeration.
  if (user) {
    const token = randomToken(32);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await db.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [user.id, hashToken(token), expiresAt]);

    const clientBase = env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '');
    const resetUrl = `${clientBase}/reset-password?token=${token}`;
    if (user.email) {
      await sendEmail({
        to: user.email,
        subject: 'Mr Bhai password reset',
        text: `Reset your password: ${resetUrl}\nThis link expires in 1 hour.`,
      });
    }
    // In development without SMTP, expose the token to ease testing (never in production).
    if (!env.isProduction() && !env.SMTP_HOST) {
      return sendSuccess(res, { resetToken: token, resetUrl }, 'If the account exists, a reset link has been generated.');
    }
  }
  return sendSuccess(res, null, 'If the account exists, a password reset link has been sent.');
}));

// --------------------------------------------------------------------------
// RESET PASSWORD
// --------------------------------------------------------------------------
router.post('/reset-password', authLimiter, asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) throw ApiError.badRequest('Token and new password are required.');
  if (!isStrongPassword(newPassword)) throw ApiError.badRequest('Password must be at least 8 characters with a letter and a number.');

  const rows = await db.query(
    'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used = 0 AND expires_at > NOW() LIMIT 1',
    [hashToken(token)],
  );
  const record = rows[0];
  if (!record) throw ApiError.badRequest('Invalid or expired reset token.');

  await db.withTransaction(async (conn) => {
    await conn.query('UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [await hashPassword(newPassword), record.user_id]);
    await conn.query('UPDATE password_reset_tokens SET used = 1 WHERE id = ?', [record.id]);
    await conn.query('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?', [record.user_id]);
  });

  return sendSuccess(res, null, 'Password reset successful. You can now log in.');
}));

module.exports = router;

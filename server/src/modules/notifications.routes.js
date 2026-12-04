'use strict';

const express = require('express');
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const unreadOnly = req.query.unread === 'true';
  const sql = unreadOnly
    ? 'SELECT * FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND is_read = 0 ORDER BY id DESC LIMIT 100'
    : 'SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY id DESC LIMIT 100';
  const rows = await db.query(sql, [req.user.id]);
  const unread = await db.query('SELECT COUNT(*) AS c FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND is_read = 0', [req.user.id]);
  return sendSuccess(res, rows, 'Notifications', 200, { unreadCount: unread[0].c });
}));

router.post('/:id/read', asyncHandler(async (req, res) => {
  await db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [Number(req.params.id), req.user.id]);
  return sendSuccess(res, null, 'Marked read');
}));

router.post('/read-all', asyncHandler(async (req, res) => {
  await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ? OR user_id IS NULL', [req.user.id]);
  return sendSuccess(res, null, 'All marked read');
}));

module.exports = router;

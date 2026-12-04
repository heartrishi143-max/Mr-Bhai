'use strict';

const express = require('express');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { trimStr, isEmail } = require('../utils/validators');
const { notify } = require('../services/notificationService');

const router = express.Router();

router.post('/', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = trimStr(b.name);
  const email = trimStr(b.email || '');
  const message = trimStr(b.message || '', 2000);
  if (!name) throw ApiError.badRequest('Name is required.');
  if (email && !isEmail(email)) throw ApiError.badRequest('Invalid email.');
  if (!message) throw ApiError.badRequest('Message is required.');

  await notify({
    userId: null,
    type: 'contact',
    title: `Contact message from ${name}`,
    message: `${email || 'no email'}: ${message}`.slice(0, 1000),
    data: { name, email, subject: trimStr(b.subject || '') },
  });

  return sendSuccess(res, null, 'Thank you! Your message has been sent.');
}));

module.exports = router;

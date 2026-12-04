'use strict';

const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Centralized error handler.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  // MySQL errors
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'A record with that value already exists.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 409;
    message = 'Related record constraint violation.';
  } else if (err.code === 'ER_BAD_NULL_ERROR' || err.code === 'ER_TRUNCATED_WRONG_VALUE' || err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    statusCode = 422;
    message = 'Database constraint violation.';
  } else if (err.code === 'ER_DATA_TOO_LONG') {
    statusCode = 422;
    message = 'A field value is too long.';
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired token.';
  }

  // Multer-style / body-parser errors
  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body too large.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON body.';
  }

  const isOperational = err instanceof ApiError || err.isOperational;
  if (statusCode >= 500) {
    // eslint-disable-next-line no-console
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
    if (!env.isProduction() && !isOperational) {
      details = { stack: err.stack };
    } else if (!isOperational) {
      message = 'Internal server error';
      details = null;
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
    error: message,
    ...(details ? { details } : {}),
    ...(err.code ? { code: err.code } : {}),
  });
}

module.exports = errorHandler;

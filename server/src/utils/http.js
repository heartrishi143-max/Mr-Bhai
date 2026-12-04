'use strict';

function sendSuccess(res, data = null, message = 'Success', statusCode = 200, meta = null) {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

function sendCreated(res, data = null, message = 'Created') {
  return sendSuccess(res, data, message, 201);
}

function sendPaginated(res, data, pagination, message = 'Success') {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination,
  });
}

module.exports = { sendSuccess, sendCreated, sendPaginated };

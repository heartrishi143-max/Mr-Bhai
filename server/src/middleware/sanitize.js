'use strict';

// Trim string fields recursively in req.body to reduce trivial injection/XSS noise.
// (SQL injection is prevented by parameterized queries; this is defense in depth.)
function sanitizeInput(req, res, next) {
  req.body = sanitizeValue(req.body);
  next();
}

function sanitizeValue(value) {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = sanitizeValue(v);
    return out;
  }
  return value;
}

module.exports = { sanitizeInput, sanitizeValue };

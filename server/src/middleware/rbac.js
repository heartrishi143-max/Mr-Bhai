'use strict';

const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/constants');

// requireRole('admin','staff')
function requireRole(...roles) {
  const allowed = roles.flat();
  return function roleGuard(req, res, next) {
    if (!req.user) return next(ApiError.unauthorized());
    if (!allowed.includes(req.user.role)) {
      return next(ApiError.forbidden(`Requires role: ${allowed.join(' or ')}`));
    }
    return next();
  };
}

const requireAdmin = requireRole(ROLES.ADMIN);
const requireAdminOrStaff = requireRole(ROLES.ADMIN, ROLES.STAFF);
const requireRider = requireRole(ROLES.RIDER);
const requireCustomer = requireRole(ROLES.CUSTOMER);

// Admin OR owns the resource (id matches req.params.userId or req.body.user_id etc.)
function requireSelfOrAdmin(getResourceUserId) {
  return function selfOrAdmin(req, res, next) {
    if (!req.user) return next(ApiError.unauthorized());
    if (req.user.role === ROLES.ADMIN) return next();
    const resourceUserId = getResourceUserId ? getResourceUserId(req) : req.params.userId;
    if (String(resourceUserId) === String(req.user.id)) return next();
    return next(ApiError.forbidden());
  };
}

module.exports = {
  requireRole,
  requireAdmin,
  requireAdminOrStaff,
  requireRider,
  requireCustomer,
  requireSelfOrAdmin,
  ROLES,
};

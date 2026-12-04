'use strict';

const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const {
  COUNTRY,
  SUPPORTED_DELIVERY_AREAS,
  DELIVERY_UNAVAILABLE_MESSAGE,
} = require('../config/constants');
const { canonicalAreaName, isSupportedAreaName } = require('../utils/validators');

// ---------------------------------------------------------------------------
// The single source of truth for delivery restriction.
// NEVER trust a client-submitted area: re-read the active delivery_areas record.
// Works with either the shared `db` wrapper or a raw mysql2 transaction conn.
// ---------------------------------------------------------------------------

async function run(executor, sql, params) {
  const ex = executor || db;
  if (ex === db) return db.query(sql, params);
  const [rows] = await ex.query(sql, params);
  return rows;
}

async function listAreas({ activeOnly = false } = {}, conn = null) {
  const sql = activeOnly
    ? 'SELECT * FROM delivery_areas WHERE is_active = 1 AND country = ? ORDER BY name'
    : 'SELECT * FROM delivery_areas WHERE country = ? ORDER BY name';
  return run(conn, sql, [COUNTRY]);
}

async function findArea(name, conn = null) {
  const canonical = canonicalAreaName(name);
  if (!canonical) return null;
  const rows = await run(conn, 'SELECT * FROM delivery_areas WHERE name = ? AND country = ? LIMIT 1', [canonical, COUNTRY]);
  return rows[0] || null;
}

// Throws ApiError if the area is not one of the four authorized, active areas.
async function assertSupportedActiveArea(name, conn = null) {
  if (!isSupportedAreaName(name)) {
    throw new ApiError(422, DELIVERY_UNAVAILABLE_MESSAGE, { deliveryArea: name }, 'DELIVERY_AREA_NOT_SUPPORTED');
  }
  const area = await findArea(name, conn);
  if (!area) {
    throw new ApiError(422, DELIVERY_UNAVAILABLE_MESSAGE, { deliveryArea: name }, 'DELIVERY_AREA_NOT_SUPPORTED');
  }
  if (area.country !== COUNTRY) {
    throw new ApiError(422, 'Delivery is only available in Sri Lanka.', null, 'COUNTRY_NOT_SUPPORTED');
  }
  if (!area.is_active) {
    throw new ApiError(
      422,
      `Delivery is currently disabled in ${area.name}. Please choose another area.`,
      { deliveryArea: area.name },
      'DELIVERY_AREA_DISABLED',
    );
  }
  return area;
}

async function checkAvailability(name) {
  try {
    const area = await assertSupportedActiveArea(name);
    return {
      available: true,
      area: area.name,
      deliveryCharge: Number(area.delivery_charge),
      minOrderAmount: Number(area.min_order_amount),
      estimatedMinutes: area.estimated_minutes,
      message: `Delivery is available in ${area.name}.`,
    };
  } catch (err) {
    return {
      available: false,
      area: canonicalAreaName(name) || name || null,
      message: err.message || DELIVERY_UNAVAILABLE_MESSAGE,
      code: err.code || 'DELIVERY_AREA_NOT_SUPPORTED',
    };
  }
}

// Guard against any attempt to expand delivery beyond the four areas / Sri Lanka.
function assertCannotAddArea() {
  throw ApiError.forbidden(
    'Delivery areas are fixed. Only these four Sri Lankan areas are supported: ' +
      SUPPORTED_DELIVERY_AREAS.join(', '),
  );
}

module.exports = {
  listAreas,
  findArea,
  assertSupportedActiveArea,
  checkAvailability,
  assertCannotAddArea,
  SUPPORTED_DELIVERY_AREAS,
};

'use strict';

const express = require('express');
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/http');
const { COUNTRY, CURRENCY, SUPPORTED_DELIVERY_AREAS, FOOD_CATEGORIES, ORDER_STATUSES } = require('../config/constants');

const router = express.Router();

// Public restaurant settings + business constants.
router.get('/', asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT setting_key, setting_value FROM restaurant_settings');
  const map = {}; for (const r of rows) map[r.setting_key] = r.setting_value;
  return sendSuccess(res, {
    ...map,
    restaurant_name: map.restaurant_name || 'Mr Bhai',
    country: COUNTRY,
    currency: CURRENCY,
    country_code: 'LK',
    supported_delivery_areas: SUPPORTED_DELIVERY_AREAS,
    food_categories: FOOD_CATEGORIES,
    order_statuses: ORDER_STATUSES,
  });
}));

module.exports = router;

'use strict';

// ---------------------------------------------------------------------------
// Mr Bhai — hard business constants.
// These are NOT configurable. The application operates ONLY in Sri Lanka and
// delivery is STRICTLY limited to the four authorized areas below.
// ---------------------------------------------------------------------------

const COUNTRY = 'Sri Lanka';
const COUNTRY_CODE = 'LK';
const CURRENCY = 'LKR';
const CURRENCY_SYMBOL = 'Rs.';

// The ONLY four areas where Mr Bhai delivers. Canonical spelling.
const SUPPORTED_DELIVERY_AREAS = Object.freeze([
  'Maradankadawala',
  'Ihala Puliyanakulam',
  'Ganewalpola',
  'Kekirawa',
]);

// Lower-cased alias -> canonical name, for tolerant matching.
const AREA_ALIASES = new Map(
  SUPPORTED_DELIVERY_AREAS.map((name) => [name.toLowerCase(), name]),
);

// Sri Lankan phone handling.
// Mobile: +94 7X XXXXXXX  or local 07X XXXXXXX  (X = digit). National destination code starts with 7.
const SRI_LANKA_COUNTRY_DIAL_CODE = '94';
const SRI_LANKA_MOBILE_REGEX = /^\+94[0-9]{9}$/; // normalized form
const SRI_LANKA_MOBILE_PREFIX_REGEX = /^7[0-9]{8}$/; // national significant number

// Order statuses (exactly as required).
const ORDER_STATUS = Object.freeze({
  ORDER_PLACED: 'Order Placed',
  ORDER_CONFIRMED: 'Order Confirmed',
  PREPARING_FOOD: 'Preparing Food',
  READY_FOR_PICKUP: 'Ready for Pickup',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
});

const ORDER_STATUSES = Object.freeze(Object.values(ORDER_STATUS));

// Allowed forward transitions. Cancellation allowed from any non-terminal state.
const ORDER_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.ORDER_PLACED]: [ORDER_STATUS.ORDER_CONFIRMED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.ORDER_CONFIRMED]: [ORDER_STATUS.PREPARING_FOOD, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING_FOOD]: [ORDER_STATUS.READY_FOR_PICKUP, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.READY_FOR_PICKUP]: [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

const TERMINAL_ORDER_STATUSES = Object.freeze([ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED]);

const PAYMENT_METHOD = Object.freeze({
  CASH_ON_DELIVERY: 'Cash on Delivery',
  ONLINE_PAYMENT: 'Online Payment',
});

const PAYMENT_METHODS = Object.freeze(Object.values(PAYMENT_METHOD));

const PAYMENT_STATUS = Object.freeze({
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
});

const PAYMENT_PROVIDER = Object.freeze({
  COD: 'COD',
  PAYHERE: 'PAYHERE',
  SANDBOX: 'SANDBOX',
});

const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  ADMIN: 'admin',
  STAFF: 'staff',
  RIDER: 'rider',
});

const FOOD_CATEGORIES = Object.freeze([
  'Arabian Mandi',
  'Biriyani',
  'Shawarma',
  'Grilled Chicken',
  'Kottu',
  'Burgers',
  'Pizza',
  'Noodles',
  'Short Eats',
  'Beverages',
  'Desserts',
]);

const DELIVERY_UNAVAILABLE_MESSAGE =
  'Sorry, Mr Bhai currently delivers only within Maradankadawala, Ihala Puliyanakulam, Ganewalpola and Kekirawa, Sri Lanka. Delivery is not available in your area.';

module.exports = {
  COUNTRY,
  COUNTRY_CODE,
  CURRENCY,
  CURRENCY_SYMBOL,
  SUPPORTED_DELIVERY_AREAS,
  AREA_ALIASES,
  SRI_LANKA_COUNTRY_DIAL_CODE,
  SRI_LANKA_MOBILE_REGEX,
  SRI_LANKA_MOBILE_PREFIX_REGEX,
  ORDER_STATUS,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  TERMINAL_ORDER_STATUSES,
  PAYMENT_METHOD,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  PAYMENT_PROVIDER,
  ROLES,
  FOOD_CATEGORIES,
  DELIVERY_UNAVAILABLE_MESSAGE,
};

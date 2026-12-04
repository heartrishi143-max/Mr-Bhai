// Mirrors server/src/config/constants.js. These are hard business rules:
// Mr Bhai operates ONLY in Sri Lanka and delivers ONLY to these 4 areas.

export const COUNTRY = 'Sri Lanka';
export const CURRENCY = 'LKR';
export const CURRENCY_SYMBOL = 'Rs.';

export const SUPPORTED_DELIVERY_AREAS = Object.freeze([
  'Maradankadawala',
  'Ihala Puliyanakulam',
  'Ganewalpola',
  'Kekirawa',
]);

export const DELIVERY_UNAVAILABLE_MESSAGE =
  'Delivery is currently available only within Maradankadawala, Ihala Puliyanakulam, Ganewalpola and Kekirawa, Sri Lanka.';

export const FOOD_CATEGORIES = Object.freeze([
  'Arabian Mandi', 'Biriyani', 'Shawarma', 'Grilled Chicken', 'Kottu',
  'Burgers', 'Pizza', 'Noodles', 'Short Eats', 'Beverages', 'Desserts',
]);

export const ORDER_STATUS = Object.freeze({
  ORDER_PLACED: 'Order Placed',
  ORDER_CONFIRMED: 'Order Confirmed',
  PREPARING_FOOD: 'Preparing Food',
  READY_FOR_PICKUP: 'Ready for Pickup',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
});
export const ORDER_STATUSES = Object.freeze(Object.values(ORDER_STATUS));

export const PAYMENT_METHOD = Object.freeze({
  CASH_ON_DELIVERY: 'Cash on Delivery',
  ONLINE_PAYMENT: 'Online Payment',
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'Pending', PAID: 'Paid', FAILED: 'Failed', REFUNDED: 'Refunded',
});

export const ROLES = Object.freeze({
  CUSTOMER: 'customer', ADMIN: 'admin', STAFF: 'staff', RIDER: 'rider',
});

export const ORDER_STEPS = [
  ORDER_STATUS.ORDER_PLACED,
  ORDER_STATUS.ORDER_CONFIRMED,
  ORDER_STATUS.PREPARING_FOOD,
  ORDER_STATUS.READY_FOR_PICKUP,
  ORDER_STATUS.OUT_FOR_DELIVERY,
  ORDER_STATUS.DELIVERED,
];

export const DEFAULT_AREA_FEES = {
  Maradankadawala: { delivery_charge: 250, min_order_amount: 500, estimated_minutes: 35 },
  'Ihala Puliyanakulam': { delivery_charge: 200, min_order_amount: 500, estimated_minutes: 30 },
  Ganewalpola: { delivery_charge: 200, min_order_amount: 500, estimated_minutes: 30 },
  Kekirawa: { delivery_charge: 250, min_order_amount: 500, estimated_minutes: 35 },
};

export const HERO_IMAGE =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=2000&q=80';
export const MANDI_IMAGE =
  'https://images.unsplash.com/photo-1562967914-608f82629447?auto=format&fit=crop&w=1200&q=80';

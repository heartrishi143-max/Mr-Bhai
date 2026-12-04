'use strict';

// Brand display name comes from APP_NAME in .env (default: Mr Bhai).
require('dotenv').config();

function str(name, fallback = '') {
  const v = process.env[name];
  return v === undefined || v === null || v === '' ? fallback : v;
}

function int(name, fallback) {
  const v = parseInt(process.env[name], 10);
  return Number.isFinite(v) ? v : fallback;
}

function bool(name, fallback = false) {
  const v = process.env[name];
  if (v === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
}

const env = {
  NODE_ENV: str('NODE_ENV', 'development'),
  PORT: int('PORT', 5000),
  APP_NAME: str('APP_NAME', 'Mr Bhai'),
  APP_URL: str('APP_URL', 'http://localhost:5000'),
  CLIENT_URL: str('CLIENT_URL', 'http://localhost:5173'),

  DB_HOST: str('DB_HOST', '127.0.0.1'),
  DB_PORT: int('DB_PORT', 3306),
  DB_USER: str('DB_USER', 'root'),
  DB_PASSWORD: str('DB_PASSWORD', ''),
  DB_NAME: str('DB_NAME', 'arabian_food'),
  DB_CONNECTION_LIMIT: int('DB_CONNECTION_LIMIT', 10),

  JWT_ACCESS_SECRET: str('JWT_ACCESS_SECRET', 'dev_access_secret_change_me_please_32_chars_min'),
  JWT_REFRESH_SECRET: str('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_me_please_32_chars_min'),
  JWT_ACCESS_EXPIRES_IN: str('JWT_ACCESS_EXPIRES_IN', '1h'),
  JWT_REFRESH_EXPIRES_IN: str('JWT_REFRESH_EXPIRES_IN', '7d'),
  BCRYPT_ROUNDS: int('BCRYPT_ROUNDS', 10),

  RATE_LIMIT_WINDOW_MS: int('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  RATE_LIMIT_MAX: int('RATE_LIMIT_MAX', 300),
  AUTH_RATE_LIMIT_MAX: int('AUTH_RATE_LIMIT_MAX', 20),
  ORDER_RATE_LIMIT_MAX: int('ORDER_RATE_LIMIT_MAX', 30),

  PAYMENT_PROVIDER: str('PAYMENT_PROVIDER', 'sandbox').toLowerCase(),
  PAYMENT_CURRENCY: str('PAYMENT_CURRENCY', 'LKR'),
  PAYMENT_SUCCESS_URL: str('PAYMENT_SUCCESS_URL', 'http://localhost:5173/checkout/payment-success'),
  PAYMENT_CANCEL_URL: str('PAYMENT_CANCEL_URL', 'http://localhost:5173/checkout/payment-cancel'),
  PAYMENT_NOTIFY_URL: str('PAYMENT_NOTIFY_URL', 'http://localhost:5000/api/payments/payhere/notify'),

  PAYHERE_MERCHANT_ID: str('PAYHERE_MERCHANT_ID', ''),
  PAYHERE_SECRET: str('PAYHERE_SECRET', ''),
  PAYHERE_CHECKOUT_URL: str('PAYHERE_CHECKOUT_URL', 'https://www.payhere.lk/pay/checkout'),
  PAYHERE_SANDBOX: bool('PAYHERE_SANDBOX', true),

  SMTP_HOST: str('SMTP_HOST', ''),
  SMTP_PORT: int('SMTP_PORT', 587),
  SMTP_USER: str('SMTP_USER', ''),
  SMTP_PASSWORD: str('SMTP_PASSWORD', ''),
  SMTP_FROM: str('SMTP_FROM', 'no-reply@arabianfood.lk'),

  COUNTRY: 'Sri Lanka',
  CURRENCY: 'LKR',

  isProduction: () => env.NODE_ENV === 'production',
};

module.exports = env;

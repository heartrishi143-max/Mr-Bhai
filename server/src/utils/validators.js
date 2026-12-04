'use strict';

const {
  COUNTRY,
  SUPPORTED_DELIVERY_AREAS,
  AREA_ALIASES,
  SRI_LANKA_COUNTRY_DIAL_CODE,
  SRI_LANKA_MOBILE_PREFIX_REGEX,
  SRI_LANKA_MOBILE_REGEX,
} = require('../config/constants');

// ---------------------------------------------------------------------------
// Sri Lankan phone validation.
// Accepts: +94XXXXXXXXX, 0094XXXXXXXXX, 94XXXXXXXXX, 0XXXXXXXXX (local mobile),
// and common spaced/dashed variants. Normalizes to +94XXXXXXXXX.
// Sri Lankan mobile national significant numbers start with 7 and have 9 digits.
// ---------------------------------------------------------------------------
function normalizeSriLankanPhone(input) {
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/[\s\-().]/g, '');
  if (s === '') return null;

  // International dialing prefix 00 -> strip.
  if (s.startsWith('00')) s = s.slice(2);

  let national;
  if (s.startsWith('+')) {
    const rest = s.slice(1);
    if (rest.startsWith(SRI_LANKA_COUNTRY_DIAL_CODE)) {
      national = rest.slice(SRI_LANKA_COUNTRY_DIAL_CODE.length);
    } else {
      return null; // other country code -> not a Sri Lankan number
    }
  } else if (s.startsWith(SRI_LANKA_COUNTRY_DIAL_CODE) && s.length === SRI_LANKA_COUNTRY_DIAL_CODE.length + 9) {
    national = s.slice(SRI_LANKA_COUNTRY_DIAL_CODE.length);
  } else if (s.startsWith('0')) {
    national = s.slice(1); // local format 0XXXXXXXXX
  } else {
    national = s; // bare national significant number
  }

  if (!/^[0-9]+$/.test(national)) return null;
  if (!SRI_LANKA_MOBILE_PREFIX_REGEX.test(national)) return null; // must be mobile (7X...)
  return '+' + SRI_LANKA_COUNTRY_DIAL_CODE + national;
}

function isSriLankanMobile(input) {
  return normalizeSriLankanPhone(input) !== null;
}

function isSriLankanPhone(input) {
  // Alias kept for readability; validation targets Sri Lankan mobiles.
  return isSriLankanMobile(input);
}

// ---------------------------------------------------------------------------
// Delivery area validation (frontend mirrors this; backend re-checks vs DB).
// ---------------------------------------------------------------------------
function canonicalAreaName(name) {
  if (typeof name !== 'string') return null;
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ');
  return AREA_ALIASES.get(key) || null;
}

function isSupportedAreaName(name) {
  return canonicalAreaName(name) !== null;
}

function listSupportedAreas() {
  return [...SUPPORTED_DELIVERY_AREAS];
}

// ---------------------------------------------------------------------------
// Country: Sri Lanka only. Reject any explicit non-Sri-Lanka country.
// ---------------------------------------------------------------------------
function isSriLanka(country) {
  if (country === undefined || country === null || country === '') return true; // default
  const c = String(country).trim().toLowerCase();
  return c === COUNTRY.toLowerCase() || c === 'lk' || c === 'lka' || c === 'sri lanka';
}

// ---------------------------------------------------------------------------
// Password strength: min 8, at least one letter + one number. (Upper/symbol recommended.)
// ---------------------------------------------------------------------------
function isStrongPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return false;
  if (!/[a-zA-Z]/.test(pw)) return false;
  if (!/[0-9]/.test(pw)) return false;
  return true;
}

function isEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function trimStr(v, max = 255) {
  if (v === undefined || v === null) return '';
  return String(v).trim().slice(0, max);
}

function toMoney(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return NaN;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function isPositiveInt(v) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0;
}

module.exports = {
  COUNTRY,
  SRI_LANKA_COUNTRY_DIAL_CODE,
  SRI_LANKA_MOBILE_REGEX,
  normalizeSriLankanPhone,
  isSriLankanMobile,
  isSriLankanPhone,
  canonicalAreaName,
  isSupportedAreaName,
  listSupportedAreas,
  isSriLanka,
  isStrongPassword,
  isEmail,
  trimStr,
  toMoney,
  isPositiveInt,
};

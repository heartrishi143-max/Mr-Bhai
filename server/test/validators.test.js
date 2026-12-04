'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const {
  normalizeSriLankanPhone,
  isSriLankanMobile,
  canonicalAreaName,
  isSupportedAreaName,
  isSriLanka,
  isStrongPassword,
  toMoney,
} = require('../src/utils/validators');
const { ORDER_TRANSITIONS, ORDER_STATUS, SUPPORTED_DELIVERY_AREAS } = require('../src/config/constants');

test('Sri Lankan phone: accepts +94 and local mobile formats', () => {
  assert.equal(normalizeSriLankanPhone('+94771234567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('0771234567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('077 123 4567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('+94 77 123 4567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('0094771234567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('94771234567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('077-123-4567'), '+94771234567');
  assert.ok(isSriLankanMobile('0781234567'));
});

test('Sri Lankan phone: rejects invalid / international', () => {
  assert.equal(normalizeSriLankanPhone('+14155550123'), null);
  assert.equal(normalizeSriLankanPhone('+919876543210'), null);
  assert.equal(normalizeSriLankanPhone('12345'), null);
  assert.equal(normalizeSriLankanPhone('0112345678'), null); // landline not mobile
  assert.equal(normalizeSriLankanPhone('abc'), null);
  assert.equal(normalizeSriLankanPhone(''), null);
  assert.equal(normalizeSriLankanPhone('+9477123456'), null); // too short
  assert.ok(!isSriLankanMobile('+44 20 7946 0958'));
});

test('only the four authorized delivery areas are supported', () => {
  assert.deepEqual(SUPPORTED_DELIVERY_AREAS, ['Maradankadawala', 'Ihala Puliyanakulam', 'Ganewalpola', 'Kekirawa']);
  assert.equal(canonicalAreaName('Maradankadawala'), 'Maradankadawala');
  assert.equal(canonicalAreaName('  kekirawa '), 'Kekirawa');
  assert.equal(canonicalAreaName('IHALA PULIYANAKULAM'), 'Ihala Puliyanakulam');
  assert.equal(canonicalAreaName('Ganewalpola'), 'Ganewalpola');
  assert.ok(isSupportedAreaName('Kekirawa'));
  // unsupported
  assert.equal(canonicalAreaName('Colombo'), null);
  assert.equal(canonicalAreaName('Kandy'), null);
  assert.equal(canonicalAreaName('Anuradhapura'), null);
  assert.ok(!isSupportedAreaName('London'));
  assert.ok(!isSupportedAreaName(''));
});

test('country is Sri Lanka only', () => {
  assert.ok(isSriLanka('Sri Lanka'));
  assert.ok(isSriLanka('sri lanka'));
  assert.ok(isSriLanka('LK'));
  assert.ok(isSriLanka(undefined));
  assert.ok(!isSriLanka('India'));
  assert.ok(!isSriLanka('United States'));
  assert.ok(!isSriLanka('Singapore'));
});

test('password strength', () => {
  assert.ok(isStrongPassword('Abcdef12'));
  assert.ok(!isStrongPassword('short'));
  assert.ok(!isStrongPassword('allletters'));
  assert.ok(!isStrongPassword('12345678'));
});

test('money rounding', () => {
  assert.equal(toMoney(10.005), 10.01);
  assert.equal(toMoney('1099.5'), 1099.5);
  assert.ok(Number.isNaN(toMoney('x')));
});

test('order status flow', () => {
  assert.equal(ORDER_STATUS.ORDER_PLACED, 'Order Placed');
  assert.equal(ORDER_STATUS.DELIVERED, 'Delivered');
  assert.ok(ORDER_TRANSITIONS[ORDER_STATUS.ORDER_PLACED].includes(ORDER_STATUS.ORDER_CONFIRMED));
  assert.ok(ORDER_TRANSITIONS[ORDER_STATUS.OUT_FOR_DELIVERY].includes(ORDER_STATUS.DELIVERED));
  assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.DELIVERED], []);
  assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.CANCELLED], []);
});

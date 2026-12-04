'use strict';

const { CURRENCY, COUNTRY } = require('../config/constants');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function money(n) {
  return `${CURRENCY} ${Number(n || 0).toFixed(2)}`;
}

function settingsMap(rows) {
  const m = {};
  for (const r of rows || []) m[r.setting_key] = r.setting_value;
  return m;
}

function renderInvoiceHtml(order, settingsRows = []) {
  const s = settingsMap(settingsRows);
  const restaurantName = s.restaurant_name || 'Mr Bhai';
  const address = s.address || 'Sri Lanka';
  const phone = s.phone || '';
  const email = s.email || '';

  const itemsHtml = (order.items || []).map((it) => `
    <tr>
      <td>${esc(it.food_name)}</td>
      <td style="text-align:center">${it.quantity}</td>
      <td style="text-align:right">${money(it.unit_price)}</td>
      <td style="text-align:right">${money(it.subtotal)}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Invoice ${esc(order.order_number)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#0B1F3A;margin:32px;}
  .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #C9973A;padding-bottom:12px;}
  h1{color:#0B1F3A;margin:0;} .brand{color:#C9973A;}
  table{width:100%;border-collapse:collapse;margin-top:16px;}
  th,td{border:1px solid #ddd;padding:8px;font-size:13px;}
  th{background:#FBF3E4;text-align:left;}
  .totals{margin-top:16px;width:320px;margin-left:auto;}
  .totals td{border:none;padding:4px 8px;}
  .grand{font-weight:bold;font-size:15px;border-top:2px solid #0B1F3A;}
  .meta{margin-top:16px;font-size:13px;}
  .badge{display:inline-block;background:#E8791D;color:#fff;padding:2px 8px;border-radius:4px;}
  @media print{body{margin:0;}}
</style></head><body>
  <div class="head">
    <div>
      <h1 class="brand">${esc(restaurantName)}</h1>
      <div style="font-size:12px;color:#555">Sri Lanka-only food ordering · Currency ${CURRENCY}</div>
      <div style="font-size:12px;margin-top:6px">${esc(address)}<br>${phone ? esc(phone) : ''}${email ? '<br>' + esc(email) : ''}</div>
    </div>
    <div style="text-align:right">
      <h2 style="margin:0">INVOICE</h2>
      <div>Order <strong>${esc(order.order_number)}</strong></div>
      <div>Date ${esc(new Date(order.created_at).toLocaleString())}</div>
      <div class="badge">${esc(order.status)}</div>
    </div>
  </div>

  <div class="meta">
    <strong>Bill to / Deliver to</strong><br>
    ${esc(order.customer_name)}<br>
    ${esc(order.customer_phone)}<br>
    ${order.customer_email ? esc(order.customer_email) + '<br>' : ''}
    ${esc(order.house_number)}, ${esc(order.street_name)}<br>
    ${esc(order.town || order.city)}, <strong>${esc(order.delivery_area)}</strong><br>
    ${COUNTRY}<br>
    Landmark: ${esc(order.nearby_landmark)}
    ${order.delivery_instructions ? '<br>Instructions: ' + esc(order.delivery_instructions) : ''}
  </div>

  <table>
    <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit (${CURRENCY})</th><th style="text-align:right">Subtotal (${CURRENCY})</th></tr></thead>
    <tbody>${itemsHtml}</tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal</td><td style="text-align:right">${money(order.subtotal)}</td></tr>
    <tr><td>Discount${order.coupon_code ? ' (' + esc(order.coupon_code) + ')' : ''}</td><td style="text-align:right">-${money(order.discount_amount)}</td></tr>
    <tr><td>Delivery charge (${esc(order.delivery_area)})</td><td style="text-align:right">${money(order.delivery_charge)}</td></tr>
    <tr><td>Tax</td><td style="text-align:right">${money(order.tax_amount)}</td></tr>
    <tr class="grand"><td>Total</td><td style="text-align:right">${money(order.total_amount)}</td></tr>
  </table>

  <div class="meta">
    Payment method: <strong>${esc(order.payment_method)}</strong> · Payment status: <strong>${esc(order.payment_status)}</strong><br>
    Estimated delivery: ${order.estimated_delivery_at ? esc(new Date(order.estimated_delivery_at).toLocaleString()) : 'N/A'}
  </div>

  <p style="margin-top:24px;font-size:12px;color:#777">Thank you for ordering from ${esc(restaurantName)}. Sri Lanka-only delivery in Maradankadawala, Ihala Puliyanakulam, Ganewalpola &amp; Kekirawa.</p>
  <script>window.print && window.print()</script>
</body></html>`;
}

module.exports = { renderInvoiceHtml };

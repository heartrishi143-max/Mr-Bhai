'use strict';

const env = require('../config/env');

// Optional email. If nodemailer + SMTP are configured, real email is sent.
// Otherwise it logs (development) and resolves — app still functions.
async function sendEmail({ to, subject, text, html }) {
  if (!to) return false;
  if (!env.SMTP_HOST) {
    // eslint-disable-next-line no-console
    console.log(`[email:dev] to=${to} subject="${subject}"\n${text || html || ''}`);
    return false;
  }
  try {
    // nodemailer is optional; install it to enable real SMTP email.
    // eslint-disable-next-line global-require
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    });
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to,
      subject,
      text,
      html,
    });
    return true;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('email send failed', err.message);
    return false;
  }
}

module.exports = { sendEmail };

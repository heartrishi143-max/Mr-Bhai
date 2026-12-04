'use strict';

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  // 1) connect without DB to create it
  const bootstrap = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  await bootstrap.query(`CREATE DATABASE IF NOT EXISTS \`${env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await bootstrap.end();

  // 2) apply schema
  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  await conn.query(schema);
  await conn.end();

  // eslint-disable-next-line no-console
  console.log(`[db] schema applied to database "${env.DB_NAME}"`);
}

if (require.main === module) {
  migrate().then(() => process.exit(0)).catch((err) => { console.error('[db] migrate failed:', err.message); process.exit(1); });
}

module.exports = { migrate };

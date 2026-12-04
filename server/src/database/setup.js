'use strict';

const { migrate } = require('./migrate');
const { seed } = require('./seed');
const db = require('../config/db');

async function setup() {
  await migrate();
  await seed();
  await db.close();
}

if (require.main === module) {
  setup().then(() => process.exit(0)).catch((err) => { console.error('[db] setup failed:', err.message); process.exit(1); });
}

module.exports = { setup };

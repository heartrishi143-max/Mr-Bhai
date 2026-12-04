'use strict';

require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const env = require('../config/env');
const { COUNTRY, CURRENCY, SUPPORTED_DELIVERY_AREAS } = require('../config/constants');

// ---------------------------------------------------------------------------
// Seed data. Idempotent (INSERT IGNORE / ON DUPLICATE KEY).
// ---------------------------------------------------------------------------

const AREA_DEFAULTS = {
  Maradankadawala: { delivery_charge: 250.0, min_order_amount: 500.0, estimated_minutes: 35 },
  'Ihala Puliyanakulam': { delivery_charge: 200.0, min_order_amount: 500.0, estimated_minutes: 30 },
  Ganewalpola: { delivery_charge: 200.0, min_order_amount: 500.0, estimated_minutes: 30 },
  Kekirawa: { delivery_charge: 250.0, min_order_amount: 500.0, estimated_minutes: 35 },
};

const CATEGORIES = [
  { name: 'Arabian Mandi', slug: 'arabian-mandi', description: 'Traditional slow-cooked mandi with fragrant rice.', sort_order: 1 },
  { name: 'Biriyani', slug: 'biriyani', description: 'Sri Lankan style biriyani with spices.', sort_order: 2 },
  { name: 'Shawarma', slug: 'shawarma', description: 'Spit-grilled shawarma wraps and plates.', sort_order: 3 },
  { name: 'Grilled Chicken', slug: 'grilled-chicken', description: 'Char-grilled chicken, marinated Arabian style.', sort_order: 4 },
  { name: 'Kottu', slug: 'kottu', description: 'Chopped roti kottu, Sri Lankan favourite.', sort_order: 5 },
  { name: 'Burgers', slug: 'burgers', description: 'Juicy burgers, classic & Arabian.', sort_order: 6 },
  { name: 'Pizza', slug: 'pizza', description: 'Wood-fired pizzas.', sort_order: 7 },
  { name: 'Noodles', slug: 'noodles', description: 'Stir-fried noodles.', sort_order: 8 },
  { name: 'Short Eats', slug: 'short-eats', description: 'Snacks & short eats.', sort_order: 9 },
  { name: 'Beverages', slug: 'beverages', description: 'Drinks, juices, soft drinks.', sort_order: 10 },
  { name: 'Desserts', slug: 'desserts', description: 'Sweet treats.', sort_order: 11 },
];

// sample foods. images are placeholder URLs (replace with real photography in admin).
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=70`;
const FOODS = [
  { cat: 'Arabian Mandi', name: 'Chicken Mandi', price: 1250, discount_price: 1099, img: U('photo-1562967914-608f82629447'), popular: 1, desc: 'Slow-cooked chicken with saffron rice & Arabian spices.', prep: 25 },
  { cat: 'Arabian Mandi', name: 'Mutton Mandi', price: 1550, discount_price: null, img: U('photo-1544025162-d76694221a52'), popular: 1, desc: 'Tender mutton mandi with fragrant rice.', prep: 30 },
  { cat: 'Arabian Mandi', name: 'Fish Mandi', price: 1350, discount_price: null, img: U('photo-1519708227418-c8fd9a32b7a2'), popular: 0, desc: 'Grilled fish mandi with herbed rice.', prep: 25 },
  { cat: 'Biriyani', name: 'Chicken Biriyani', price: 850, discount_price: 750, img: U('photo-1631292784640-4b4d6e58a2a4'), popular: 1, desc: 'Sri Lankan chicken biriyani.', prep: 20 },
  { cat: 'Biriyani', name: 'Mutton Biriyani', price: 1050, discount_price: null, img: U('photo-1589302168068-964664d93dc0'), popular: 0, desc: 'Rich mutton biriyani.', prep: 25 },
  { cat: 'Biriyani', name: 'Egg Biriyani', price: 700, discount_price: null, img: U('photo-1601050690597-df0568f70950'), popular: 0, desc: 'Egg biriyani with spices.', prep: 18 },
  { cat: 'Shawarma', name: 'Chicken Shawarma', price: 550, discount_price: 499, img: U('photo-1529006557810-2740c6335b4c'), popular: 1, desc: 'Spit-grilled chicken shawarma wrap.', prep: 12 },
  { cat: 'Shawarma', name: 'Beef Shawarma', price: 600, discount_price: null, img: U('photo-1603360946369-dc9bbdffe535'), popular: 0, desc: 'Beef shawarma with garlic sauce.', prep: 12 },
  { cat: 'Shawarma', name: 'Shawarma Plate', price: 850, discount_price: null, img: U('photo-1544025162-ccbf5e1a46d7'), popular: 0, desc: 'Shawarma with rice & fries.', prep: 15 },
  { cat: 'Grilled Chicken', name: 'Grilled Chicken Full', price: 1100, discount_price: 999, img: U('photo-1598103442079-342d0e34ec1e'), popular: 1, desc: 'Whole grilled chicken, Arabian marinade.', prep: 25 },
  { cat: 'Grilled Chicken', name: 'Grilled Chicken Half', price: 650, discount_price: null, img: U('photo-1555939594-58d7cb561ad1'), popular: 0, desc: 'Half grilled chicken.', prep: 20 },
  { cat: 'Grilled Chicken', name: 'Grilled Chicken Skewers', price: 750, discount_price: null, img: U('photo-1555939594-58d7cb561ad1'), popular: 0, desc: 'Chicken skewers.', prep: 15 },
  { cat: 'Kottu', name: 'Chicken Kottu', price: 800, discount_price: 700, img: U('photo-1601050690597-df0568f70950'), popular: 1, desc: 'Chopped roti kottu with chicken.', prep: 18 },
  { cat: 'Kottu', name: 'Cheese Kottu', price: 850, discount_price: null, img: U('photo-1601050690597-df0568f70950'), popular: 0, desc: 'Kottu with cheese.', prep: 18 },
  { cat: 'Kottu', name: 'Egg Kottu', price: 650, discount_price: null, img: U('photo-1601050690597-df0568f70950'), popular: 0, desc: 'Egg kottu.', prep: 15 },
  { cat: 'Burgers', name: 'Chicken Burger', price: 650, discount_price: 599, img: U('photo-1568901346375-23c9450c58cd'), popular: 1, desc: 'Crispy chicken burger.', prep: 15 },
  { cat: 'Burgers', name: 'Beef Burger', price: 750, discount_price: null, img: U('photo-1550547660-d9450f859349'), popular: 0, desc: 'Beef patty burger.', prep: 15 },
  { cat: 'Burgers', name: 'Arabian Burger', price: 800, discount_price: null, img: U('photo-1568901346375-23c9450c58cd'), popular: 0, desc: 'Arabian spiced burger.', prep: 15 },
  { cat: 'Pizza', name: 'Chicken Pizza', price: 1200, discount_price: 1050, img: U('photo-1565299624946-b28f40a0ae38'), popular: 1, desc: 'Wood-fired chicken pizza.', prep: 20 },
  { cat: 'Pizza', name: 'Margherita Pizza', price: 950, discount_price: null, img: U('photo-1574071318508-1cdbab80549c'), popular: 0, desc: 'Classic margherita.', prep: 18 },
  { cat: 'Noodles', name: 'Chicken Noodles', price: 650, discount_price: null, img: U('photo-1612929633738-8fe44f7eccd5'), popular: 0, desc: 'Stir-fried chicken noodles.', prep: 15 },
  { cat: 'Noodles', name: 'Vegetable Noodles', price: 550, discount_price: null, img: U('photo-1612929633738-8fe44f7eccd5'), popular: 0, desc: 'Veg noodles.', prep: 12 },
  { cat: 'Short Eats', name: 'French Fries', price: 350, discount_price: null, img: U('photo-1573080496219-bb080dd4f877'), popular: 1, desc: 'Crispy fries.', prep: 8 },
  { cat: 'Short Eats', name: 'Chicken Nuggets', price: 450, discount_price: null, img: U('photo-1562967914-608f82629447'), popular: 0, desc: 'Chicken nuggets.', prep: 10 },
  { cat: 'Short Eats', name: 'Samosa', price: 120, discount_price: null, img: U('photo-1601050690597-df0568f70950'), popular: 0, desc: 'Crispy samosa.', prep: 8 },
  { cat: 'Beverages', name: 'Soft Drink', price: 120, discount_price: null, img: U('photo-1622483767028-3f66f323ef04'), popular: 1, desc: 'Chilled soft drink.', prep: 2 },
  { cat: 'Beverages', name: 'Fresh Lime Juice', price: 200, discount_price: null, img: U('photo-1621263764928-df1444c5e851'), popular: 0, desc: 'Fresh lime.', prep: 5 },
  { cat: 'Beverages', name: 'Bottled Water', price: 80, discount_price: null, img: U('photo-1548839140-29a749e1cf4d'), popular: 0, desc: 'Bottled water.', prep: 1 },
  { cat: 'Desserts', name: 'Kunafa', price: 550, discount_price: 499, img: U('photo-1578985545062-69928f1d958c'), popular: 1, desc: 'Cheesy kunafa with syrup.', prep: 12 },
  { cat: 'Desserts', name: 'Baklava', price: 450, discount_price: null, img: U('photo-1578985545062-69928f1d958c'), popular: 0, desc: 'Sweet baklava.', prep: 5 },
  { cat: 'Desserts', name: 'Ice Cream', price: 300, discount_price: null, img: U('photo-1497034825429-c343d7c627f1'), popular: 0, desc: 'Ice cream.', prep: 3 },
];

const SETTINGS = {
  restaurant_name: 'Mr Bhai',
  tagline: 'Sri Lanka-only Arabian flavours',
  country: COUNTRY,
  currency: CURRENCY,
  phone: '+94 789313861',
  email: 'hello@arabianfood.lk',
  address: 'Maradankadawala, Anuradhapura, Sri Lanka',
  opening_hours: 'Daily 10:00 - 23:00',
  about: 'Mr Bhai serves authentic Arabian cuisine in Sri Lanka, delivering only within Maradankadawala, Ihala Puliyanakulam, Ganewalpola and Kekirawa.',
  delivery_areas_note: 'Delivery is currently available only in Maradankadawala, Ihala Puliyanakulam, Ganewalpola and Kekirawa, Sri Lanka.',
  min_order_amount: '500',
  delivery_charge: '250',
  estimated_delivery_minutes: '30',
  favicon_url: '/favicon.svg',
  logo_url: '',
};

async function seed() {
  // ---- additive migration: profile photos (safe for existing databases) ----
  const hasAvatar = await db.query(
    `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'avatar_url'`,
  );
  if (!hasAvatar[0]?.c) {
    await db.query('ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500) NULL AFTER password_hash');
    console.log('[db] added users.avatar_url');
  }

  // ---- additive migration: live delivery locations ----
  await db.query(`
    CREATE TABLE IF NOT EXISTS delivery_locations (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      order_id BIGINT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NULL,
      kind ENUM('rider','customer') NOT NULL DEFAULT 'rider',
      latitude DECIMAL(10,7) NOT NULL,
      longitude DECIMAL(10,7) NOT NULL,
      accuracy INT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_loc_order (order_id, kind, created_at),
      CONSTRAINT fk_loc_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      CONSTRAINT fk_loc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  // ---- delivery areas (exactly four) ----
  for (const name of SUPPORTED_DELIVERY_AREAS) {
    const d = AREA_DEFAULTS[name];
    await db.query(
      `INSERT INTO delivery_areas (name, slug, country, is_active, delivery_charge, min_order_amount, estimated_minutes)
       VALUES (?, ?, ?, 1, ?, ?, ?)
       ON DUPLICATE KEY UPDATE country = VALUES(country)`,
      [name, name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), COUNTRY, d.delivery_charge, d.min_order_amount, d.estimated_minutes],
    );
  }

  // ---- categories ----
  const catIds = {};
  for (const c of CATEGORIES) {
    await db.query(
      `INSERT INTO categories (name, slug, description, sort_order, is_active) VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE description = VALUES(description), sort_order = VALUES(sort_order)`,
      [c.name, c.slug, c.description, c.sort_order],
    );
    const row = await db.query('SELECT id FROM categories WHERE slug = ? LIMIT 1', [c.slug]);
    catIds[c.name] = row[0].id;
  }

  // ---- foods ----
  for (const f of FOODS) {
    const slug = f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await db.query(
      `INSERT INTO foods (category_id, name, slug, description, price, discount_price, image_url, is_available, is_popular, preparation_time_minutes, stock_quantity, sku)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, ?)
       ON DUPLICATE KEY UPDATE description = VALUES(description), price = VALUES(price), discount_price = VALUES(discount_price), image_url = VALUES(image_url)`,
      [catIds[f.cat], f.name, slug, f.desc, f.price, f.discount_price, f.img, f.popular ? 1 : 0, f.prep || 15, `AF-${slug.slice(0, 12).toUpperCase()}`],
    );
  }

  // ---- coupons ----
  const coupons = [
    { code: 'WELCOME10', description: '10% off your first order', discount_type: 'percentage', discount_value: 10, min_order_amount: 500, max_discount: 500 },
    { code: 'ARABIAN20', description: '20% off', discount_type: 'percentage', discount_value: 20, min_order_amount: 1000, max_discount: 1000 },
    { code: 'SAVE100', description: 'LKR 100 off', discount_type: 'fixed', discount_value: 100, min_order_amount: 1000, max_discount: null },
  ];
  for (const c of coupons) {
    await db.query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE description = VALUES(description)`,
      [c.code, c.description, c.discount_type, c.discount_value, c.min_order_amount, c.max_discount],
    );
  }

  // ---- restaurant settings ----
  for (const [k, v] of Object.entries(SETTINGS)) {
    await db.query('INSERT INTO restaurant_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)', [k, v]);
  }

  // ---- default admin ----
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@arabianfood.lk').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const adminPhone = process.env.ADMIN_PHONE || '+94771234567';
  const existingAdmin = await db.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (!existingAdmin.length) {
    await db.query(
      `INSERT INTO users (name, email, phone, password_hash, role, country, is_active) VALUES (?, ?, ?, ?, 'admin', ?, 1)`,
      ['Mr Bhai Admin', adminEmail, adminPhone, await bcrypt.hash(adminPassword, env.BCRYPT_ROUNDS || 10), COUNTRY],
    );
    // eslint-disable-next-line no-console
    console.log(`[db] default admin created: ${adminEmail} (password: ${adminPassword}) — CHANGE THIS in production!`);
  }

  // eslint-disable-next-line no-console
  console.log('[db] seed complete');
}

if (require.main === module) {
  seed().then(async () => { await db.close(); process.exit(0); }).catch((err) => { console.error('[db] seed failed:', err.message); process.exit(1); });
}

module.exports = { seed };

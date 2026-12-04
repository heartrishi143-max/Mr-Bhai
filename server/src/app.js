'use strict';

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiter');
const { sanitizeInput } = require('./middleware/sanitize');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./modules/auth.routes');
const addressRoutes = require('./modules/addresses.routes');
const deliveryAreaRoutes = require('./modules/deliveryAreas.routes');
const categoryRoutes = require('./modules/categories.routes');
const foodRoutes = require('./modules/foods.routes');
const cartRoutes = require('./modules/cart.routes');
const orderRoutes = require('./modules/orders.routes');
const paymentRoutes = require('./modules/payments.routes');
const couponRoutes = require('./modules/coupons.routes');
const notificationRoutes = require('./modules/notifications.routes');
const reviewRoutes = require('./modules/reviews.routes');
const adminRoutes = require('./modules/admin.routes');
const riderRoutes = require('./modules/rider.routes');
const settingsRoutes = require('./modules/settings.routes');
const contactRoutes = require('./modules/contact.routes');

const app = express();

app.set('trust proxy', 1);

// Security headers
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS (configurable allowed origins; default local dev client)
const origins = env.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true); // same-origin / curl
    if (origins.includes('*') || origins.includes(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
}));

app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '6mb' }));
// Profile photos are served from disk; file names are generated server-side.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), {
  maxAge: '1h', fallthrough: true, dotfiles: 'deny',
}));
app.use(sanitizeInput);

if (!env.isProduction()) app.use(morgan('dev'));

app.use('/api', apiLimiter);

// Health
app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok', app: env.APP_NAME, time: new Date().toISOString() });
});
app.get('/api', (req, res) => res.json({ success: true, message: `${env.APP_NAME} API`, version: '1.0.0' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/delivery-areas', deliveryAreaRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/rider', riderRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/contact', contactRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

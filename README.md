# ARABIAN FOOD

A premium, production-ready online food ordering application for Arabian cuisine in **Sri Lanka**.

> **BUSINESS RULE (non-negotiable):** ARABIAN FOOD operates **only in Sri Lanka** (currency **LKR**) and delivers **only** to:
> 1. **Maradankadawala**
> 2. **Ihala Puliyanakulam**
> 3. **Ganewalpola**
> 4. **Kekirawa**
>
> Customers from any other location **cannot** place delivery orders. This is enforced in the frontend, the REST API, the database schema (CHECK constraints + foreign keys), and the admin area management module (areas cannot be added, renamed, deleted or moved outside Sri Lanka).

**Restaurant contact:** +94 789313861 · Maradankadawala, Anuradhapura, Sri Lanka · Daily 10:00–23:00

---

## Table of contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [Project structure](#project-structure)
4. [Prerequisites](#prerequisites)
5. [Local development — Windows CMD](#local-development--windows-cmd)
6. [Local development — Ubuntu](#local-development--ubuntu)
7. [Database setup](#database-setup)
8. [Default accounts & seed data](#default-accounts--seed-data)
9. [Environment variables](#environment-variables)
10. [Running tests & builds](#running-tests--builds)
11. [Production deployment — Ubuntu VPS](#production-deployment--ubuntu-vps)
12. [API reference (summary)](#api-reference-summary)
13. [Security](#security)
14. [Delivery area enforcement](#delivery-area-enforcement)
15. [Payments](#payments)
16. [Troubleshooting](#troubleshooting)
17. [PWA & Play Store deployment](#pwa--play-store-deployment)

---

## Features

**Customer website:** hero banner, popular dishes, mandi & biriyani specials, shawarma, grilled chicken, kottu, burgers, special offers, categories, reviews, delivery areas; full food menu with search, category filter, sorting and pagination; food detail pages; shopping cart; checkout; order tracking; profile; address book; order history; notifications; contact form; FAQ.

**Authentication:** registration with Sri Lankan phone validation and delivery-area selection, login/logout, JWT access + rotating refresh tokens, forgot/reset password, profile & phone management, password change, bcrypt hashing, login-attempt lockout, RBAC (customer / admin / staff / rider).

**Orders & delivery:** server-computed totals, coupon validation, area-specific delivery charges and minimums, 7 order statuses with guarded transitions, unique order numbers (`AF-YYYYMMDD-XXXXXX`), estimated delivery time, rider assignment, printable HTML invoice, live updates over Socket.IO, notifications.

**Admin dashboard:** orders, foods, categories, customers, staff, riders, delivery areas (fixed four), coupons, payments, reviews, inventory, sales reports, restaurant settings, audit logs, live dashboard with revenue in LKR, popular foods, sales-by-day chart and status breakdown.

**Rider dashboard:** assigned orders only, customer details, full delivery address, phone link, delivery instructions, accept delivery, set out-for-delivery, mark delivered, delivery history, availability toggle, real-time updates.

**Live location tracking:** the rider can stream their GPS position from the Rider Dashboard (`rider:location` over Socket.IO); the customer sees the rider on an OpenStreetMap map on the order detail/tracking page. Customers can also share their own GPS (`customer:location`) so the rider can find the exact house. Positions are stored in `delivery_locations` and can be read from `GET /api/orders/:key/locations`. Checkout has a "Use my current location" button that adds GPS coordinates to the delivery instructions (the delivery area must still be selected from the four supported areas). Geolocation is permission-based and only active while the page is open.

**Profile photos, logo & tab icon:** every account can upload its own profile photo (JPG/PNG/WebP, max 2 MB) from **My Account**; photos appear in the customer menu, admin header and rider header. An administrator can change the website logo and browser tab icon from **Admin → Settings → Website logo URL** and **Browser tab icon (favicon URL)** — paste an image URL; leave the logo field empty for the built-in ARABIAN FOOD emblem. Changes apply immediately across the customer site, admin and rider dashboards. Uploaded profile photos are stored on disk under `server/uploads/avatars/` — never in the database.

---

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Socket.IO client, lucide-react, react-hot-toast |
| Backend | Node.js 18+, Express 4, REST API, Socket.IO, express-rate-limit, Helmet, Morgan |
| Database | MySQL 8 (InnoDB), mysql2/promise |
| Auth | JWT (access + refresh), bcryptjs, role-based access control |

---

## Project structure

```
ARABIAN_FOOD/
├── package.json               # workspace scripts (dev, build, db:setup, test)
├── README.md
├── server/
│   ├── .env.example           # copy to .env and configure
│   ├── package.json
│   ├── src/
│   │   ├── app.js             # Express app + route mounting
│   │   ├── server.js          # HTTP server + Socket.IO bootstrap
│   │   ├── config/            # env, MySQL pool, hard business constants
│   │   ├── database/          # schema.sql, migrate.js, seed.js, setup.js
│   │   ├── middleware/        # auth, RBAC, rate limiters, sanitize, errors
│   │   ├── modules/           # 15 REST route modules
│   │   ├── services/          # orders, payments, delivery areas, invoices, notifications, audit
│   │   ├── sockets/           # Socket.IO rooms & events
│   │   └── utils/             # validators, JWT, passwords, order numbers, API errors
│   └── test/                  # node:test unit tests
└── client/
    ├── .env.example           # copy to .env.local
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── api/               # Axios client + typed endpoint wrappers
        ├── components/        # Header, Footer, FoodCard, UI primitives, route guards
        ├── context/           # Auth, Cart, Notifications/Socket providers
        ├── hooks/             # useAsync
        ├── layouts/           # Customer, Admin and Rider layouts
        ├── pages/             # Customer pages
        │   ├── admin/         # Admin dashboard modules
        │   └── rider/         # Rider dashboard modules
        ├── utils/             # constants, formatting, validation helpers
        ├── App.jsx            # all routes
        ├── main.jsx
        └── index.css          # Arabian theme (navy / gold / cream)
```

---

## Prerequisites

- **Node.js 18+** and npm (Node 20 LTS or 22 LTS recommended). Check: `node --version`
- **MySQL 8.0+** running locally or remotely (MariaDB 10.6+ also works). Check: `mysql --version`
- A modern browser. Optional: SMTP credentials for password-reset emails and PayHere credentials for live online payments.

---

## Local development — Windows CMD

Open **Command Prompt** in the project folder (`cd C:\Users\YOURNAME\ARABIAN_FOOD`).

### 1. Install Node.js dependencies

```cmd
npm run install:all
```

This installs the workspace tooling, `server/` and `client/` dependencies. (Equivalent: `npm install && npm install --prefix server && npm install --prefix client`.)

### 2. Create the MySQL database

Start MySQL (XAMPP/WAMP/MySQL service), then log in:

```cmd
mysql -u root -p
```

```sql
CREATE DATABASE arabian_food CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

### 3. Configure the server

```cmd
copy server\.env.example server\.env
```

Open `server\.env` in Notepad and set at minimum:

```ini
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=arabian_food
JWT_ACCESS_SECRET=<long random string>
JWT_REFRESH_SECRET=<different long random string>
CLIENT_URL=http://localhost:5173
```

Generate strong secrets with:

```cmd
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 4. Configure the client

```cmd
copy client\.env.example client\.env.local
```

Defaults point to `http://localhost:5000/api` and `http://localhost:5000` — change them if your server runs elsewhere.

### 5. Migrate and seed the database

```cmd
npm run db:setup
```

This creates all tables and inserts the seed data: the **four** delivery areas, 11 categories, 31 foods, 3 coupons, restaurant settings and the default admin account.

### 6. Start both apps

```cmd
npm run dev
```

- Customer site: **http://localhost:5173**
- API: **http://localhost:5000/api**
- Health check: **http://localhost:5000/api/health**

Useful individual commands:

```cmd
npm run dev:server
npm run dev:client
npm run build
npm start
npm test
```

---

## Local development — Ubuntu

```bash
sudo apt update
sudo apt install -y mysql-server nodejs npm git
sudo mysql_secure_installation
```

Create the database:

```bash
sudo mysql -e "CREATE DATABASE arabian_food CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mysql -e "CREATE USER 'arabian'@'localhost' IDENTIFIED BY 'strong_password';"
sudo mysql -e "GRANT ALL PRIVILEGES ON arabian_food.* TO 'arabian'@'localhost'; FLUSH PRIVILEGES;"
```

Then follow steps 1, 3–6 above using `cp` instead of `copy` and a text editor such as `nano`:

```bash
npm run install:all
cp server/.env.example server/.env
cp client/.env.example client/.env.local
nano server/.env          # set DB_USER=arabian, DB_PASSWORD=strong_password, JWT secrets
npm run db:setup
npm run dev
```

---

## Database setup

| Command | What it does |
|---|---|
| `npm run db:migrate` | Re-creates all tables from `server/src/database/schema.sql` (destructive). |
| `npm run db:seed` | Inserts/updates the seed data (idempotent). |
| `npm run db:setup` | Migrate + seed in one step. |

Tables: `users`, `customer_addresses`, `delivery_areas`, `categories`, `foods`, `carts`, `cart_items`, `orders`, `order_items`, `order_status_history`, `payments`, `delivery_riders`, `delivery_assignments`, `coupons`, `reviews`, `notifications`, `restaurant_settings`, `audit_logs`, `refresh_tokens`, `password_reset_tokens`, `login_attempts`.

All tables use InnoDB with primary keys, foreign keys, indexes and CHECK constraints. MySQL 8 enforces the CHECK constraints.

---

## Default accounts & seed data

After `npm run db:setup`:

| Role | Email | Password | Phone |
|---|---|---|---|
| Admin | `admin@arabianfood.lk` | `Admin@12345` | `+94771234567` |

**Change the admin password immediately after first login.** To override at seed time set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_PHONE` in `server/.env` before running the seed.

Seeded delivery areas and fees:

| Area | Delivery charge | Minimum order | ETA |
|---|---:|---:|---:|
| Maradankadawala | LKR 250 | LKR 500 | 35 min |
| Ihala Puliyanakulam | LKR 200 | LKR 500 | 30 min |
| Ganewalpola | LKR 200 | LKR 500 | 30 min |
| Kekirawa | LKR 250 | LKR 500 | 35 min |

Seeded promo codes: `WELCOME10` (10%, min 500), `ARABIAN20` (20%, min 1000), `SAVE100` (LKR 100 off, min 1000).

Staff and rider accounts are **not** seeded. Log in as admin and create them in **Admin → Staff** and **Admin → Delivery Riders**. Customers register through the website.

---

## Environment variables

See `server/.env.example` and `client/.env.example` for the full annotated lists.

**Server highlights**

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `5000` | API port |
| `CLIENT_URL` | `http://localhost:5173` | Comma-separated allowed CORS origins; `*` allowed |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `127.0.0.1`, `3306`, `root`, empty, `arabian_food` | MySQL connection |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | placeholders | **Must be changed**; use 48+ random bytes |
| `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | `1h`, `7d` | Token lifetimes |
| `BCRYPT_ROUNDS` | `10` | Password hashing cost |
| `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `ORDER_RATE_LIMIT_MAX` | `300`, `20`, `30` | Rate limits |
| `PAYMENT_PROVIDER`, `PAYHERE_MERCHANT_ID`, `PAYHERE_SECRET`, `PAYMENT_*_URL` | — | Unused: online/card payments are disabled; Cash on Delivery is the only method. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | empty | When unset, password reset tokens are returned in the API response in development |

**Client highlights**

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` | REST API base URL |
| `VITE_SOCKET_URL` | `http://localhost:5000` | Socket.IO server URL |

Never commit `.env`, `.env.local` or secret values. Both are git-ignored.

---

## Running tests & builds

```bash
npm test            # backend unit tests (node:test)
npm run build       # production client build -> client/dist
npm run test:all    # both
node --check server/src/server.js
```

The production build is static files suitable for Nginx, Apache or any CDN.

---

## Production deployment — Ubuntu VPS

The example below assumes Ubuntu 22.04/24.04, a domain `arabianfood.example.com`, MySQL 8, Node 20 and PM2.

### 1. Prepare the server

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y mysql-server nginx git curl build-essential
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

Create the database/user as shown in the Ubuntu development section, then:

```bash
sudo mkdir -p /var/www/arabian-food
sudo chown -R $USER:$USER /var/www/arabian-food
cd /var/www/arabian-food
git clone <your-repository-url> .
npm run install:all
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

### 2. Configure production environment

`server/.env`:

```ini
NODE_ENV=production
PORT=5000
APP_URL=https://arabianfood.example.com
CLIENT_URL=https://arabianfood.example.com
DB_HOST=127.0.0.1
DB_USER=arabian
DB_PASSWORD=strong_password
DB_NAME=arabian_food
JWT_ACCESS_SECRET=<48-byte hex>
JWT_REFRESH_SECRET=<different 48-byte hex>
# Payments: Cash on Delivery only — no gateway configuration needed.
SMTP_HOST=<your smtp host>
SMTP_PORT=587
SMTP_USER=<your smtp user>
SMTP_PASSWORD=<your smtp password>
```

`client/.env.local`:

```ini
VITE_API_URL=https://arabianfood.example.com/api
VITE_SOCKET_URL=https://arabianfood.example.com
```

Then:

```bash
npm run db:setup
npm run build
```

### 3. Run the API with PM2

```bash
cd /var/www/arabian-food/server
pm2 start src/server.js --name arabian-food-api
pm2 save
pm2 startup   # follow the printed command to enable start on boot
```

### 4. Configure Nginx

Create `/etc/nginx/sites-available/arabian-food`:

```nginx
server {
    listen 80;
    server_name arabianfood.example.com;

    root /var/www/arabian-food/client/dist;
    index index.html;

    # React client-side routing
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Reverse proxy REST API and Socket.IO
    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|webp)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/arabian-food /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 5. TLS and firewall

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d arabianfood.example.com
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

### 6. Operational notes

- Back up MySQL daily: `mysqldump -u arabian -p arabian_food > backup.sql`
- Update with `git pull && npm run install:all && npm run db:migrate && npm run db:seed && npm run build && pm2 restart arabian-food-api`
- `db:migrate` recreates tables — do **not** run it on a live database with real orders unless you have a backup. Use `db:seed` for safe data refreshes.
- Set `NODE_ENV=production` so stack traces are hidden and security headers are strict.

---

## API reference (summary)

Base URL: `/api`. All normal responses use `{ success, message, data }`; paginated lists add `pagination: { page, limit, total, totalPages }`. Errors use `{ success:false, message, error, code?, details? }`.

| Module | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`; `GET/PUT /auth/me` |
| Addresses | `GET/POST /addresses`, `PUT/DELETE /addresses/:id`, `POST /addresses/:id/default` |
| Delivery areas | `GET /delivery-areas`, `/check?area=`, `/:name`, `/:name/stats`; `PUT /:name` (admin/staff). Adding/deleting areas is blocked by the API. |
| Categories | `GET/POST /categories`, `GET/PUT/DELETE /categories/:id` |
| Foods | `GET/POST /foods`, `GET /foods/popular`, `GET/PUT/PATCH/DELETE /foods/:id`; filters `page,limit,category,search,popular,available,sort` |
| Cart | `GET /cart`, `POST /cart/items`, `PUT/DELETE /cart/items/:foodId`, `DELETE /cart` (guest carts use `x-session-id`) |
| Orders | `POST /orders`, `GET /orders/my`, `GET /orders/tracking/:key`, `GET /orders/:key`, `GET /orders/:key/invoice` (HTML), `POST /orders/:id/cancel`, `POST /orders/:id/review` |
| Payments | `GET /payments/methods` (Cash on Delivery only), `GET /payments`, `GET /payments/summary`; legacy gateway callback endpoints are unused |
| Coupons | `POST /coupons/validate`, `GET/POST /coupons`, `PUT/DELETE /coupons/:id` |
| Notifications | `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` |
| Reviews | `GET /reviews`, `GET /reviews/all`, `POST /reviews/:id/approve`, `DELETE /reviews/:id` |
| Admin | `/admin/dashboard`, `/admin/reports/sales`, `/admin/reports/areas`, `/admin/orders*`, `/admin/customers*`, `/admin/staff*`, `/admin/riders*`, `/admin/inventory*`, `/admin/settings`, `/admin/audit-logs` |
| Rider | `/rider/me`, `/rider/orders`, `/rider/history`, `/rider/orders/:id`, accept/status/delivered, `/rider/availability` |
| System | `GET /settings`, `POST /contact`, `GET /health` |

Authenticated requests send `Authorization: Bearer <accessToken>`. Socket.IO connects with `auth: { token }` and supports `order:subscribe`, `order:unsubscribe` and `notifications:subscribe`; server events include `order:status`, `order:updated`, `order:assigned`, `delivery:assigned`, `delivery:accepted`, `order:payment` and `notification`.

---

## Security

- Passwords hashed with bcrypt; never stored in plain text.
- JWT access + rotating refresh tokens stored server-side (hashed) with revocation.
- Failed-login tracking with timed account lockout.
- RBAC enforced on every privileged route and in the UI.
- Parameterized SQL queries via mysql2 prepared statements (no string interpolation of user input).
- Recursive input sanitization/trimming, strict validation, and DB CHECK constraints.
- Helmet security headers, configurable CORS allow-list, request-size limits.
- Rate limiting for the API, auth endpoints and order placement.
- **Card/online payments are disabled** — Cash on Delivery only; no card details are collected or stored.

---

## Delivery area enforcement

The four-area rule is enforced at every layer:

1. **Database:** `delivery_areas` has a CHECK constraint limiting `name` to the four canonical areas; `orders`, `order_items` and `customer_addresses` reference valid areas via foreign keys; `country` is CHECK-constrained to `Sri Lanka`; `currency` to `LKR`.
2. **API:** registration, checkout address creation and order placement canonicalize the submitted area and reject unsupported or disabled areas with `DELIVERY_AREA_NOT_SUPPORTED` / `DELIVERY_AREA_DISABLED`. Explicit non-Sri-Lankan countries are rejected with `COUNTRY_NOT_SUPPORTED`.
3. **Admin:** `POST /api/delivery-areas` and `DELETE /api/delivery-areas/:name` always return 403. Admins may only change the charge, minimum order, ETA and active flag.
4. **Frontend:** area pickers contain only the four supported areas; checkout and registration validate area and phone; all totals and delivery charges are recalculated by the server.

Phone numbers must be valid Sri Lankan mobiles: `0771234567`, `+94771234567`, `+94 77 123 4567` and similar forms are normalized to `+94771234567`.

---

## Payments

- **Cash on Delivery only** — the customer pays the rider in cash when the order arrives; the order becomes Paid when marked Delivered.
- Online/card payment (PayHere, sandbox) is **disabled**. Checkout no longer offers it and the API rejects any order that is not Cash on Delivery.
- Currency is always LKR. No card details are collected or stored.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot connect to the ARABIAN FOOD server` | Start the API (`npm run dev:server`) and confirm `VITE_API_URL` points to it. |
| CORS errors in browser | Ensure the browser origin is listed in server `CLIENT_URL` (comma separated). |
| `Access denied for user` | Check `DB_USER`/`DB_PASSWORD` in `server/.env` and MySQL grants. |
| `Unknown database 'arabian_food'` | Run `npm run db:setup` and confirm `DB_NAME`. |
| Login returns "Account is disabled" | Enable the user in Admin → Customers/Staff. |
| Reset email not arriving | Without SMTP configured, development mode returns a `resetToken`/`resetUrl` in the API response and displays the link on the Forgot Password page. |
| Client build fails after pulling changes | Delete `client/node_modules`, run `npm run install:all` again, then `npm run build`. |
| Another app is already using port 5173 | Open the site at `http://127.0.0.1:5173` and make sure that origin is listed in server `CLIENT_URL` (the supplied `.env` already includes it). Vite can also be started with `--port 5174`; add that origin to `CLIENT_URL` too. |

---

## PWA & Play Store deployment

ARABIAN FOOD is a **Progressive Web App (PWA)**: it ships a web app manifest (`client/public/manifest.webmanifest`), install icons and a service worker (`client/public/sw.js`) that caches the app shell while leaving `/api/` and `/socket.io/` traffic untouched. It is **installable directly from a browser** on Android, ChromeOS and desktop — no app store is required for installation.

### Test installation in the browser

1. Serve the production build over **HTTPS** (or `localhost`) — installation and service workers require a secure context. Run `npm run build` and deploy `client/dist` as described in the Ubuntu VPS section (Nginx + Certbot provides HTTPS).
2. Open the deployed site in **Google Chrome** on Android or desktop.
3. In Chrome choose **Install app** from the address bar / three-dot menu (on Android: **Add to Home screen**) and confirm the prompt. "ARABIAN FOOD" then opens standalone in its own window and appears in the app drawer.
4. Optional check: load the app once, go offline and reopen it — the cached app shell still opens. Live data (menu, orders, tracking) still requires the API and a network connection.

> `npm run dev` on `localhost` is fine for local install testing, but real users need a valid HTTPS deployment.

### Publish to Google Play

**Option A — TWA via PWABuilder (simplest):**

1. Deploy the PWA to a public HTTPS URL with a valid manifest, icons and service worker.
2. Visit **https://pwabuilder.com**, enter the deployed URL and choose the **Android / Trusted Web Activity** package option.
3. Set the package name to **`lk.arabianfood.app`**, complete the app details, and download the **signed AAB** (Android App Bundle) — or the unsigned bundle and sign it with your own upload key.
4. Upload the signed AAB in **Google Play Console** under **Create app → Production → Create new release**, complete the store listing and Data Safety form, then submit for review.

**Option B — Capacitor wrapper (native shell):**

Run these commands in the project root (they add npm dependencies and are intentionally **not** executed here):

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init ARABIANFOOD lk.arabianfood.app
npm run build
npx cap add android
npx cap sync
```

Then open the generated `android/` project in **Android Studio** and use **Build → Build Bundle(s) / APK(s) → Build Android App Bundle (AAB)**, sign it with your upload key, and upload the AAB to Google Play Console.

### Requirements & permissions

- Publishing requires a **Google Play Developer account** (one-time registration fee of about **US$25**) and a public **privacy policy URL**. Actual publishing must be done by the app owner in the Play Console — it **cannot be done from this machine**.
- The app **requests geolocation permission** to support live delivery tracking. When submitting to Google Play, you **must declare location permission in the Data Safety form** and explain that it is used only for delivery tracking.

---

© ARABIAN FOOD — made in Sri Lanka. `طعم الجزيرة العربية في سريلانكا`

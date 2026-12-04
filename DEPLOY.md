# Mr Bhai — deployment guide

## Current state

| Item | Status |
|---|---|
| `https://mr-bhai-client.vercel.app` | ✅ Working static frontend (new Mr Bhai branding) |
| `https://mr-bhai-rfes.vercel.app` | ❌ `FUNCTION_INVOCATION_FAILED` |
| `https://mr-bhai.vercel.app` | ❌ `FUNCTION_INVOCATION_FAILED` |
| Backend / API / MySQL | ⚠️ Not hosted yet |

The two failing Vercel projects tried to run the Express server as a Vercel serverless function. Vercel is right for the **frontend only**; the Express + MySQL + Socket.IO backend needs a Node host. Use the **`mr-bhai-client`** Vercel project and delete or ignore the other two.

The deployed frontend currently has no `VITE_API_URL`, so it still calls `http://localhost:5000`. Login, menu data and orders will not work until step 2 below is done.

---

## 1. Host the backend on Railway (Node + MySQL together)

1. Go to **railway.com**, sign up, and create a project from GitHub repo
   `heartrishi143-max/Mr-Bhai`.
2. In that project: **New → Database → Add MySQL**.
3. Deploy the app service from the same repo. `railway.json` makes Railway run `npm start`.
4. In the app service's **Variables** tab, set (values come from the MySQL service's Variables tab):

   ```ini
   NODE_ENV=production
   DB_HOST=${{MySQL.MYSQL_HOST}}
   DB_PORT=${{MySQL.MYSQL_PORT}}
   DB_USER=${{MySQL.MYSQL_USER}}
   DB_PASSWORD=${{MySQL.MYSQL_PASSWORD}}
   DB_NAME=${{MySQL.MYSQL_DATABASE}}
   JWT_ACCESS_SECRET=<long random string>
   JWT_REFRESH_SECRET=<different long random string>
   CLIENT_URL=https://mr-bhai-client.vercel.app
   APP_URL=https://<your-railway-domain>
   PAYMENT_PROVIDER=sandbox
   COUNTRY=Sri Lanka
   CURRENCY=LKR
   ```

   Generate secrets with:
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

5. Create the tables and seed data once. With the Railway CLI linked to the project:

   ```bash
   railway run npm run db:setup
   ```

6. In **Settings → Networking**, generate a public domain for the app service, e.g.
   `https://mr-bhai-production.up.railway.app`. Copy it.

> A Ubuntu VPS also works — see section 11 of `README.md` for the PM2 + Nginx + MySQL setup.

---

## 2. Point the Vercel frontend at the backend

Vercel dashboard → **`mr-bhai-client`** → **Settings → Environment Variables**:

```ini
VITE_API_URL=https://<your-railway-domain>/api
VITE_SOCKET_URL=https://<your-railway-domain>
```

Then open **Deployments → (latest) → Redeploy** with the build cache cleared.

---

## 3. Important notes

- `CLIENT_URL` on the backend must contain the **exact** frontend origin
  (`https://mr-bhai-client.vercel.app`) or the browser will block API calls (CORS).
- Live GPS/location works because both Vercel and Railway serve HTTPS.
- Cash on Delivery is the only payment method.
- For a nicer address, add a custom domain to the `mr-bhai-client` Vercel project and
  include that origin in `CLIENT_URL` too.
- If a fresh clone is used, run `npm run install:all` before `npm run db:setup`.

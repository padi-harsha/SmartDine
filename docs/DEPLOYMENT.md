# SmartDine Production Deployment Guide

## 1. MongoDB Atlas Setup (Persistent Database)
1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com) and create an M0/M10 cluster.
2. Under **Database Access**, create a database user (e.g. `smartdine_app`) with a strong password and `readWrite` permissions on `smartdine` (or `atlasAdmin`).
3. Under **Network Access**, add your server IP (or Render outbound IPs; `0.0.0.0/0` only for temporary testing).
4. Copy theSRV connection string from **Connect → Drivers** (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/smartdine?retryWrites=true&w=majority`), URL-encoding any special characters in `<password>`.
5. Put that URI in `backend/.env` as `MONGODB_URI=...` and keep `USE_IN_MEMORY_DB=false`.
   - SmartDine intentionally refuses to start in normal dev/production if `MONGODB_URI` fails so you never lose data to a silent memory fallback.
   - Verify connectivity via `GET /api/v1/health` (returns `database.connected: true`, `dbName`, `host`, and `latencyMs`).
6. Run `npm run seed` once to populate the 9 categories, 82 sample dishes, and 8 QR tables safely (idempotent: existing items and prices are never overwritten).
7. Create your admin and staff accounts using `npm run create-admin`.

## 2. Render Backend (WebSocket + API)
1. Connect your repository to Render using the root `render.yaml` Blueprint.
2. Set environment variables:
   - `NODE_ENV=production`
   - `USE_IN_MEMORY_DB=false`
   - `MONGODB_URI=<your-atlas-uri>`
   - `CLIENT_URL=https://<your-vercel-domain>`
   - `CORS_ORIGINS=https://<your-vercel-domain>`
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET` (64+ random chars)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `GEMINI_API_KEY` (optional)
3. Verify `/api/v1/health` returns `{ status: "ok" }`.

## 3. Vercel Frontend
1. Import `frontend/` as the Root Directory in Vercel (`frontend/vercel.json` handles SPA rewrites and image caching).
2. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api/v1` and `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`.
3. Bind your custom domain with HTTPS enforced.

## 4. Pre-Launch Owner Checklist
- [ ] Update restaurant address, phone, email, hours, and GST/service charge rates in `/admin/settings`.
- [ ] Review and approve `Privacy Policy` and `Terms & Conditions` legal entity notices, then uncheck the owner-review banner in Admin Settings.
- [ ] Configure Razorpay Live keys and webhook URL (`https://<api-domain>/api/v1/payments/razorpay/webhook`).
- [ ] Print and place generated table QR codes from `/admin/tables`.

## Pre-launch blockers (verified missing)

Launch only after every item is done. These cannot be completed from the codebase:

- Custom domain connected, HTTPS working, `CORS_ORIGINS` and `CLIENT_URL` set to it.
- Replace `https://smartdine.example.com` in `frontend/public/sitemap.xml` with the real domain.
- Resolve image provenance and attribution (`docs/IMAGE_ASSETS.md`).
- Owner approval of the sample menu, prices, allergens, restaurant address, phone, and the legal pages.
- Production secrets, Razorpay live keys (after test-mode verification), MongoDB Atlas network access.

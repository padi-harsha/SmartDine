# SmartDine - QR-Based Restaurant Ordering & Management System

SmartDine is a full-stack MERN + TypeScript restaurant ordering, kitchen display, waiter service, and administration platform built for an editorial Indian dining experience.

## Architecture & Stack

- **Frontend (`frontend/`)**: React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, GSAP, Three.js + React Three Fiber, Zustand, TanStack Query, Recharts, Socket.IO Client, Lucide Icons.
- **Backend (`backend/`)**: Node.js, Express.js, TypeScript, MongoDB + Mongoose (13 structured models), Socket.IO, JWT (access + refresh rotation) + bcrypt, Zod validation, Helmet, CORS, Rate Limiting, Razorpay SDK, Gemini API (with rule-based menu fallback), QRCode.
- **Testing**: Vitest, Supertest, React Testing Library, Playwright.

## Project Structure

```
smartdine/
├── backend/
│   ├── src/
│   │   ├── config/          # Env validation (Zod) & MongoDB connection
│   │   ├── controllers/     # Auth, Menu, Tables, Orders, Payments, Reviews/Offers, Admin, Assistant
│   │   ├── middleware/      # JWT auth, RBAC, error handling
│   │   ├── models/          # 13 Mongoose schemas
│   │   ├── routes/          # Express v1 API router
│   │   ├── scripts/         # seed.ts, createAdmin.ts, prepareImages.mjs
│   │   ├── services/        # Pricing engine, order state machine, Razorpay, Gemini, audit logs
│   │   ├── sockets/         # Authenticated Socket.IO rooms
│   │   ├── tests/           # Vitest + Supertest integration & security tests
│   │   └── validators/      # Zod schemas
├── frontend/
│   ├── public/images/dishes/ # 82 dish-specific WebP images (provenance gaps listed in docs/IMAGE_ASSETS.md)
│   ├── e2e/                 # Playwright end-to-end browser verification
│   └── src/
│       ├── animations/      # Framer Motion variants
│       ├── components/      # MenuCard, CartDrawer, Culinary3DShowcase, FoodAssistantWidget, MagneticCursor
│       ├── hooks/           # Socket.IO & device capability hooks
│       ├── layouts/         # CustomerLayout, KitchenLayout, AdminLayout
│       ├── pages/           # Customer, Kitchen, Waiter, and Admin pages
│       ├── services/        # Typed API client with JWT refresh
│       ├── store/           # Zustand stores (cart, table session, staff auth)
│       ├── tests/           # Vitest + Testing Library unit/component specs
│       └── utils/           # Currency & status formatting helpers
├── docs/
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── IMAGE_ASSETS.md
├── .env.example
├── render.yaml
└── package.json
```

## Windows PowerShell Setup Instructions

1. **Install dependencies**:
   ```powershell
   npm install
   ```

2. **Configure environment variables** (only the backend file is required):
   ```powershell
   Copy-Item backend\.env.example backend\.env
   # Optional. Leave frontend\.env out in development; the Vite proxy handles /api and /socket.io.
   # Copy-Item frontend\.env.example frontend\.env
   ```
   Edit `backend\.env`: set `MONGODB_URI` (default `mongodb://127.0.0.1:27017/smartdine` for local MongoDB) and replace the three secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`) with long random values. Generate one with:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   - **Persistent Database Policy**: SmartDine refuses to start if `MONGODB_URI` is unreachable so data is never silently lost in memory. Only set `USE_IN_MEMORY_DB=true` for explicit isolated testing.
   - Leave `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` blank to use Pay at Counter only. For test-mode online payments, add Razorpay **test** keys to `backend\.env` and the key id to `frontend\.env` as `VITE_RAZORPAY_KEY_ID`.
   - Set `GEMINI_API_KEY` to enable Gemini; when unset, the rule-based assistant runs. Both only recommend dishes that exist in MongoDB.
   - See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for MongoDB Atlas.

3. **Seed the development menu and QR tables**:
   ```powershell
   npm run seed
   ```

4. **Create staff accounts securely (Admin, Kitchen, Waiter)**:
   ```powershell
   npm run create-admin -- --email=admin@yourrestaurant.com --password=StrongPassword123! --name="Owner Admin" --role=admin
   npm run create-admin -- --email=chef@yourrestaurant.com --password=StrongPassword123! --name="Head Chef" --role=kitchen
   npm run create-admin -- --email=waiter@yourrestaurant.com --password=StrongPassword123! --name="Floor Captain" --role=waiter
   ```

5. **Run both Frontend (5173) and Backend (5000)**:
   ```powershell
   npm run dev
   ```

6. **Run Tests, Linting & Builds**:
   ```powershell
   npm run lint
   npm run build
   npm test
   npm run test:e2e
   ```

## Menu shows no dishes? Checklist

Run these in order. Each one isolates one layer.

```powershell
# 1. Is MongoDB running? (Windows service)
Get-Service MongoDB

# 2. Is the backend up and connected to the database you expect?
Invoke-RestMethod http://localhost:5000/api/v1/health

# 3. Does the API return dishes? (expect 82)
(Invoke-RestMethod http://localhost:5000/api/v1/menu).data.Count

# 4. If 0, seed. Safe to repeat: it only inserts what is missing and never edits your records.
npm run seed

# 5. Does the same data arrive through the frontend proxy? (expect 82)
(Invoke-RestMethod http://localhost:5173/api/v1/menu).data.Count
```

The menu page now shows an explicit error with a "Try again" button when the API fails, instead of an empty list. If step 5 fails but step 3 works, you are not running the frontend through `npm run dev` on port 5173 (the dev server now refuses to silently move to another port).

## Tests

```powershell
npm run lint
npm run build
npm test                 # backend uses an in-memory MongoDB it downloads on first run
npm run test:e2e         # needs: npx playwright install chromium
```

To run the backend suite against your local MongoDB instead of the in-memory download, point it at a database whose name ends in `_test` (it is dropped afterwards):

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/smartdine_test"; npm --workspace=backend run test
```

See [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) for what was and was not verified, and [docs/CHANGES.md](docs/CHANGES.md) for the list of modified files.

# Change log: final completion pass

## Root cause of the empty menu

Reproduced by running the real API against a seeded database. The data layer was correct: the seed inserts 9 categories and 82 dishes, and `GET /api/v1/menu` returns all 82. The failure was in the request path:

1. The CORS check threw an `Error` for any origin other than exactly `http://localhost:5173`. Express turned that into **HTTP 500**. This triggers when the page is opened at `127.0.0.1`, a LAN IP, or when Vite silently moves to port 5174 because 5173 is busy.
2. Copying `.env.example` to `frontend/.env` set `VITE_API_URL=http://localhost:5000/api/v1`, which made every browser request cross-origin, so (1) could hit.
3. `MenuPage` only handled "loading" and "empty". A failed request looked identical to "no dishes".

## Fixes

| Area | Change |
| :--- | :--- |
| CORS | New `backend/src/config/cors.ts`, used by both Express and Socket.IO. Production allows only `CORS_ORIGINS`; development also allows any localhost / 127.0.0.1 port. A rejected origin gets no CORS headers instead of a 500. |
| Dev server | `strictPort` so the frontend never silently moves to another port. Frontend `.env` is now optional; the Vite proxy handles `/api`, `/uploads`, `/socket.io`. |
| Menu page | Explicit error state with the failure reason and a retry button. Dish count hidden while loading or failed. |
| Env files | `.env.example` split into `backend/.env.example` and `frontend/.env.example`. |
| Seed | Idempotent gap-fill: sample dishes with no customization options or add-ons receive category defaults (62 and 17 dishes respectively on your existing DB). Never touches non-empty fields or non-sample records. Add-on prices are sample values pending owner approval. |
| Orders | Concurrent submits with the same idempotency key now return the existing order instead of a 409/500 from the unique index. |
| Dependencies | 8 vulnerabilities to 0 without `--force`: `zod` 4.6.7, `vitest` 5.1.2, `sharp` 0.35.6 (also moved from devDependencies to dependencies because the upload endpoint imports it at runtime), `ws` pinned through `overrides`. Lockfile regenerated. |
| Performance | Admin, kitchen and waiter screens are code-split. The customer entry bundle fell from 356 kB to 285 kB and the 407 kB charts chunk is no longer preloaded on customer pages. |
| Design rules | All em dashes removed from code, copy and seed text. Text pills (`rounded-full`) replaced with the project's restrained radius. Removed backdrop blur on the hero badge. |
| Accessibility | Darker text variants of sage, amber and muted ink to pass WCAG AA contrast (brand colours #87A96B, #5A3E2B, #D5851F unchanged). Dark text on amber buttons. Labelled the range and select controls on Recommendations. Linked labels to inputs on staff login. |
| SEO | Per-route document titles. |
| Tests | Backend tests can run against a real MongoDB through `MONGODB_TEST_URI`. New tests for the CORS regression, full-menu contract and concurrent idempotency. New frontend tests for the menu error state. E2E no longer hard-codes a personal Windows screenshot path. |

## Modified files

Added: `backend/.env.example`, `backend/src/config/cors.ts`, `frontend/.env.example`, `frontend/src/tests/menuPage.test.tsx`, `docs/CHANGES.md`, `docs/TESTING_REPORT.md`.
Removed: `frontend/debug.log` (Chromium log).

Modified:
`.env.example`, `.gitignore`, `README.md`, `package.json`, `package-lock.json`,
`backend/package.json`, `backend/src/app.ts`, `backend/src/config/db.ts`, `backend/src/controllers/orderController.ts`, `backend/src/models/RestaurantSettings.ts`, `backend/src/scripts/catalogItemsPart1.ts`, `backend/src/scripts/seedData.ts`, `backend/src/services/geminiService.ts`, `backend/src/sockets/socketServer.ts`, `backend/src/tests/smartdine.test.ts`,
`docs/IMAGE_ASSETS.md`,
`frontend/e2e/customerToKitchen.spec.ts`, `frontend/index.html`, `frontend/package.json`, `frontend/playwright.config.ts`, `frontend/tailwind.config.js`, `frontend/vite.config.ts`,
`frontend/src/App.tsx`, and em dash / pill / contrast edits in `components/DishQuickViewModal.tsx`, `components/FoodAssistantWidget.tsx`, `components/MenuCard.tsx`, `layouts/AdminLayout.tsx`, `layouts/CustomerLayout.tsx`, `layouts/KitchenLayout.tsx`, `pages/AboutPage.tsx`, `pages/CheckoutPage.tsx`, `pages/FoodDetailsPage.tsx`, `pages/HomePage.tsx`, `pages/KitchenDashboardPage.tsx`, `pages/MenuPage.tsx`, `pages/OffersPage.tsx`, `pages/OrderHistoryPage.tsx`, `pages/OrderTrackingPage.tsx`, `pages/PaymentResultPage.tsx`, `pages/RecommendationsPage.tsx`, `pages/StaffLoginPage.tsx`, `pages/WaiterDashboardPage.tsx`, `pages/admin/AdminOffersPage.tsx`, `pages/admin/AdminOrdersPage.tsx`.

## Intentionally not changed

The existing cinematic home page, GSAP and Framer Motion work, 3D brass handi showcase, magnetic cursor, cart drawer, tracking timeline and all API contracts were already present and working, and were kept. The 3D scene models a copper serving vessel, not food, and falls back for reduced motion and missing WebGL.

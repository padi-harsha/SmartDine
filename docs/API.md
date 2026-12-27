# SmartDine REST API & Socket.IO Reference

Base URL: `/api/v1`

## Public & Customer Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check with live MongoDB diagnostics (`connected`, `dbName`, `host`, `latencyMs`) and integration flags |
| `GET` | `/settings` | Public restaurant details, tax rates, opening hours |
| `GET` | `/categories` | Active food categories |
| `GET` | `/menu` | Filter menu (`category`, `search`, `dietary`, `spiceLevel`, `minPrice`, `maxPrice`, `availableOnly`, `sort`) |
| `GET` | `/menu/:idOrSlug` | Single dish details, ingredients, allergens, add-ons |
| `GET` | `/tables/validate-qr?token=TOKEN` | Validates QR token and opens/joins a table session |
| `POST` | `/service-requests` | Call waiter or request bill for an active table session |
| `POST` | `/orders/preview` | Server-authoritative subtotal, offer, coupon, and tax preview |
| `POST` | `/orders` | Creates a validated order with idempotency support |
| `GET` | `/orders/session?sessionToken=...` | Orders belonging to the current table session |
| `GET` | `/orders/:id/track?accessToken=...` | Guest order tracking (isolated via `orderAccessToken`) |
| `GET` | `/payments/config` | Razorpay configuration availability and currency settings |
| `POST` | `/payments/razorpay/create-order` | Creates server-side Razorpay order |
| `POST` | `/payments/razorpay/verify` | Verifies HMAC-SHA256 payment signature |
| `POST` | `/payments/razorpay/fail` | Records failed/cancelled online checkout |
| `POST` | `/payments/razorpay/webhook` | Raw JSON Razorpay webhook verification |
| `GET` | `/payments/receipt/:orderId?accessToken=...` | Order payment receipt |
| `GET` | `/offers` | Currently active, non-expired offers |
| `GET` | `/reviews` | Approved, visible verified reviews & rating summary |
| `POST` | `/reviews` | Submit rating/review for a `Completed` order |
| `POST` | `/assistant/chat` | Gemini AI or rule-based menu assistant |

## Staff & Admin Endpoints (JWT Bearer / HttpOnly Cookie)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public | Staff login |
| `POST` | `/auth/refresh` | Cookie/Body | Rotate access & refresh tokens |
| `POST` | `/auth/logout` | Authenticated | Invalidate refresh token |
| `GET` | `/staff/orders` | Admin, Manager, Kitchen, Waiter | Fetch kitchen/floor orders |
| `PATCH` | `/staff/orders/:id/status` | Role-scoped | Advance order status with state-machine enforcement |
| `GET` | `/waiter/overview` | Admin, Manager, Waiter | Tables, ready orders, active calls/bill requests |
| `PATCH` | `/staff/service-requests/:id` | Admin, Manager, Waiter | Acknowledge/resolve waiter & bill calls |
| `POST` | `/staff/tables/:id/close-session` | Admin, Manager, Waiter | Close table session & free table |
| `POST` | `/staff/payments/counter` | Admin, Manager, Waiter | Record verified counter cash/UPI payment |
| `GET` | `/admin/analytics` | Admin, Manager | Real DB revenue, order & dish analytics |
| `GET` | `/admin/reports/sales.csv` | Admin, Manager | CSV export of order ledger |
| `PATCH` | `/admin/settings` | Admin, Manager | Update restaurant settings & tax rates |
| `POST` | `/admin/menu/upload-image` | Admin, Manager | Upload & optimize JPEG/PNG/WebP dish image (`<= 5 MB`) to `.webp` |
| `POST/PATCH/DELETE` | `/admin/menu`, `/admin/categories` | Admin, Manager | Menu & category CRUD (including `portionSize`, `trackInventory`, `stockCount`) |
| `GET/POST/PATCH` | `/admin/tables`, `/admin/tables/:id/regenerate-token` | Admin, Manager | Table & QR code lifecycle |
| `GET/POST/PATCH/DELETE` | `/admin/offers`, `/admin/coupons` | Admin, Manager | Promotions CRUD |
| `GET/PATCH` | `/admin/reviews`, `/admin/reviews/:id/moderate` | Admin, Manager | Review moderation |
| `GET` | `/admin/payments` | Admin, Manager | Full payment ledger |
| `GET/POST/PATCH` | `/admin/staff`, `/admin/audit-logs` | Admin | Staff provisioning & audit trail |

## Socket.IO Events & Rooms

- `order:join` `{ orderId, orderAccessToken }` → joins `order:<orderId>` after token check.
- `table:join` `{ sessionToken }` → joins `table:<tableId>` after session check.
- Authenticated staff sockets automatically join `kitchen`, `waiter`, and/or `admin` rooms.
- Server emits: `order:new`, `order:updated`, `service-request:new`, `service-request:updated`, `table:updated`, `payment:updated`.

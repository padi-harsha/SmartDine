# Testing report

Run on 2026-12-08 in a Linux cloud sandbox (Node 22). Nothing below was run on your Windows laptop.

## Important limitation: database used for testing

The sandbox cannot download the MongoDB server binary (blocked), so all database-backed tests ran against **FerretDB 1.24 (SQLite backend)**, a MongoDB wire-protocol compatible server, not real MongoDB. Mongoose, indexes (including the unique idempotency index) and all queries behaved correctly, but please re-run the suites on your machine against real MongoDB (commands in README) before relying on these results.

## Executed and passed

| Check | Result |
| :--- | :--- |
| Backend TypeScript build (`tsc`) | Pass |
| Frontend TypeScript + Vite production build | Pass |
| ESLint, backend and frontend | 0 errors, 0 warnings |
| `npm audit` | 0 vulnerabilities (was 8) |
| Backend integration and security suite (Vitest + Supertest) | 15 / 15 |
| Frontend unit and component tests | 5 / 5 |
| Playwright e2e: home assets, invalid QR rejected, QR order placed, kitchen advances it over Socket.IO | 1 / 1 |
| Seed run twice against the same DB | Second run inserted nothing; 82 dishes, 9 categories, 8 tables |
| `GET /menu` | 82 dishes, 0 missing photos, 0 missing fields after gap-fill |
| Browser, 12 public pages, mobile / tablet / desktop | 0 horizontal overflow, 0 console errors |
| Automated WCAG 2.x A and AA (axe-core), 12 pages, mobile and desktop | 0 violations (after fixes) |
| Staff login through the UI, then all 9 admin screens, kitchen and waiter | All load, 0 console errors |

Backend coverage includes: price tampering ignored, server-side totals, idempotency (sequential and concurrent), order tracking isolated by access token, RBAC and kitchen to waiter lifecycle, review rules, expired coupons and offers, grounded AI assistant, admin analytics and CSV, NoSQL operator stripping, inventory, upload magic-byte validation, CORS for dev origins and unknown origins.

## Not executed

- **Razorpay test-mode payment.** Needs your test keys and a browser checkout. Signature verification, server-side amount and duplicate-payment guards were code-reviewed and the pay-at-counter path is covered by tests; the live sandbox flow was not run.
- **Gemini responses.** No API key here. The grounded rule-based assistant was tested; Gemini output was not.
- **Real MongoDB.** See above.
- **Real mobile devices, Safari, Firefox.** Only Chromium at 390, 820 and 1440 px.
- **Animation frame-rate and GPU profiling.** Reduced-motion handling and lazy loading were verified by reading and building; no performance traces were captured.
- **Manual screen-reader and keyboard walkthrough.** Automated axe only.
- **Webfonts.** The sandbox blocks Google Fonts, so pages were checked with fallback fonts. The only console errors seen were those blocked font requests.
- **Load and penetration testing.**

## Known gaps (not fixed)

1. **Image provenance.** 13 dish photos are recorded as AI-generated and 35 have no recorded source or license. See `docs/IMAGE_ASSETS.md`. Not launch-ready until resolved.
2. **Coupon usage limit is not atomic.** `usedCount` is incremented after the order is created, so two simultaneous redemptions of a coupon at its limit could both succeed.
3. **Existing databases keep old text.** The seed never overwrites records, so the seeded settings address and offer titles already stored in your DB still contain the old em dashes. Edit them in Admin, or delete only those records and re-seed.
4. **Allergen data is sample.** 12 dishes list no allergens, shown as "None declared". The kitchen must confirm all allergen data.
5. **Recharts chunk (407 kB) and three.js (821 kB)** remain large, but load only for staff screens and the home 3D section respectively.

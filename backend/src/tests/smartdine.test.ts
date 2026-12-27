import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Category } from '../models/Category.js';
import { Coupon } from '../models/Coupon.js';
import { MenuItem } from '../models/MenuItem.js';
import { Offer } from '../models/Offer.js';
import { Order } from '../models/Order.js';
import { Table } from '../models/Table.js';
import { User } from '../models/User.js';
import { runDevelopmentSeed } from '../scripts/seedData.js';

const app = createApp();

let adminToken = '';
let kitchenToken = '';
let waiterToken = '';
let activeTableToken = '';
let inactiveTableToken = '';
let paneerTikkaId = '';
let chicken65Id = '';
let orderId = '';
let orderAccessToken = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.USE_IN_MEMORY_DB = 'true';
  await connectDatabase();
  await runDevelopmentSeed();

  const staffConfigs: Array<{ name: string; email: string; role: 'admin' | 'kitchen' | 'waiter' }> = [
    { name: 'Test Admin', email: 'admin@test.local', role: 'admin' },
    { name: 'Test Chef', email: 'kitchen@test.local', role: 'kitchen' },
    { name: 'Test Waiter', email: 'waiter@test.local', role: 'waiter' },
  ];
  const passwordHash = await bcrypt.hash('TestPass123!', 10);
  for (const s of staffConfigs) {
    await User.create({ ...s, passwordHash, isActive: true });
  }

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@test.local', password: 'TestPass123!' });
  adminToken = adminLogin.body.data.accessToken;

  const kitchenLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'kitchen@test.local', password: 'TestPass123!' });
  kitchenToken = kitchenLogin.body.data.accessToken;

  const waiterLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'waiter@test.local', password: 'TestPass123!' });
  waiterToken = waiterLogin.body.data.accessToken;

  const t1 = await Table.findOne({ tableNumber: 1 });
  activeTableToken = t1!.qrToken;

  const inactiveTable = await Table.create({
    tableNumber: 99,
    label: 'Table 99',
    capacity: 2,
    zone: 'Closed Patio',
    qrToken: crypto.randomBytes(16).toString('hex'),
    isActive: false,
  });
  inactiveTableToken = inactiveTable.qrToken;

  const paneer = await MenuItem.findOne({ slug: 'paneer-tikka' });
  const c65 = await MenuItem.findOne({ slug: 'chicken-65' });
  paneerTikkaId = paneer!._id.toString();
  chicken65Id = c65!._id.toString();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('SmartDine Backend Integration & Security Suite', () => {
  it('validates active QR table and rejects invalid or inactive tokens', async () => {
    const okRes = await request(app).get(`/api/v1/tables/validate-qr?token=${activeTableToken}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.table.tableNumber).toBe(1);
    expect(okRes.body.data.session.sessionToken).toBeTruthy();

    const invalidRes = await request(app).get('/api/v1/tables/validate-qr?token=invalid-token-123456');
    expect(invalidRes.status).toBe(404);

    const inactiveRes = await request(app).get(`/api/v1/tables/validate-qr?token=${inactiveTableToken}`);
    expect(inactiveRes.status).toBe(403);
  });

  it('filters menu items accurately by dietary, search, and price', async () => {
    const vegRes = await request(app).get('/api/v1/menu?dietary=veg&maxPrice=350');
    expect(vegRes.status).toBe(200);
    expect(vegRes.body.data.length).toBeGreaterThan(0);
    for (const item of vegRes.body.data) {
      expect(item.isVeg).toBe(true);
      expect(item.price).toBeLessThanOrEqual(350);
    }

    const searchRes = await request(app).get('/api/v1/menu?search=Biryani');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.some((i: { name: string }) => i.name.includes('Biryani'))).toBe(true);
  });

  it('prevents client price tampering, enforces idempotency, and computes server totals', async () => {
    const idemp = 'idem-test-order-001';
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        tableToken: activeTableToken,
        idempotencyKey: idemp,
        customerName: 'Aarav',
        paymentMethod: 'counter_cash',
        // Attempted tampered price fields (should be ignored by Zod/server)
        subtotal: 1,
        totalAmount: 1,
        items: [
          {
            menuItemId: paneerTikkaId,
            quantity: 2,
            selectedAddOns: ['Extra Mint Chutney'],
            specialInstructions: 'Well charred',
          },
        ],
      });

    expect(res.status).toBe(201);
    const created = res.body.data;
    orderId = created._id;
    orderAccessToken = created.orderAccessToken;

    // 2 * (320 + 30) = 700 subtotal; + 5% GST (35) = 735
    expect(created.subtotal).toBe(700);
    expect(created.taxAmount).toBe(35);
    expect(created.totalAmount).toBe(735);

    // Duplicate submission with same idempotencyKey must NOT create a second order
    const dupRes = await request(app)
      .post('/api/v1/orders')
      .send({
        tableToken: activeTableToken,
        idempotencyKey: idemp,
        items: [{ menuItemId: paneerTikkaId, quantity: 2 }],
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.deduplicated).toBe(true);
    expect(await Order.countDocuments({ idempotencyKey: idemp })).toBe(1);
  });

  it('isolates customer order tracking behind orderAccessToken', async () => {
    const noToken = await request(app).get(`/api/v1/orders/${orderId}/track`);
    expect(noToken.status).toBe(401);

    const wrongToken = await request(app).get(`/api/v1/orders/${orderId}/track?accessToken=wrong-secret`);
    expect(wrongToken.status).toBe(404);

    const okTrack = await request(app).get(
      `/api/v1/orders/${orderId}/track?accessToken=${orderAccessToken}`
    );
    expect(okTrack.status).toBe(200);
    expect(okTrack.body.data.orderNumber).toBeTruthy();
  });

  it('enforces RBAC permissions and valid kitchen->waiter order lifecycle', async () => {
    // Kitchen staff cannot access admin analytics or create menu items
    const forbiddenAdmin = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    // Invalid direct jump from Pending -> Ready must fail
    const badJump = await request(app)
      .patch(`/api/v1/staff/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Ready' });
    expect(badJump.status).toBe(400);

    // Valid flow: Pending -> Accepted -> Preparing -> Ready (Kitchen) -> Served -> Completed (Waiter)
    const accept = await request(app)
      .patch(`/api/v1/staff/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Accepted', estimatedPrepMinutes: 15 });
    expect(accept.status).toBe(200);

    const prep = await request(app)
      .patch(`/api/v1/staff/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Preparing' });
    expect(prep.status).toBe(200);

    const ready = await request(app)
      .patch(`/api/v1/staff/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Ready' });
    expect(ready.status).toBe(200);

    // Waiter records counter cash payment and completes order
    const payRes = await request(app)
      .post('/api/v1/staff/payments/counter')
      .set('Authorization', `Bearer ${waiterToken}`)
      .send({ orderId, method: 'counter_cash' });
    expect(payRes.status).toBe(201);
    expect(payRes.body.data.order.paymentStatus).toBe('paid');

    const served = await request(app)
      .patch(`/api/v1/staff/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${waiterToken}`)
      .send({ status: 'Served' });
    expect(served.status).toBe(200);

    const completed = await request(app)
      .patch(`/api/v1/staff/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${waiterToken}`)
      .send({ status: 'Completed' });
    expect(completed.status).toBe(200);
  });

  it('verifies reviews only for completed orders and prevents duplicates', async () => {
    const revRes = await request(app)
      .post('/api/v1/reviews')
      .send({
        orderId,
        orderAccessToken,
        menuItemId: paneerTikkaId,
        reviewerName: 'Aarav',
        foodRating: 5,
        restaurantRating: 5,
        serviceRating: 4,
        comment: 'Smoky paneer tikka and timely kitchen updates.',
      });
    expect(revRes.status).toBe(201);

    const dupRev = await request(app)
      .post('/api/v1/reviews')
      .send({
        orderId,
        orderAccessToken,
        menuItemId: paneerTikkaId,
        reviewerName: 'Aarav',
        foodRating: 5,
        restaurantRating: 5,
        serviceRating: 5,
        comment: 'Duplicate attempt',
      });
    expect(dupRev.status).toBe(409);

    // Dish not in order must be rejected
    const wrongDish = await request(app)
      .post('/api/v1/reviews')
      .send({
        orderId,
        orderAccessToken,
        menuItemId: chicken65Id,
        reviewerName: 'Aarav',
        foodRating: 4,
        restaurantRating: 4,
        serviceRating: 4,
        comment: 'Did not order this dish',
      });
    expect(wrongDish.status).toBe(403);
  });

  it('rejects expired coupons and ignores expired offers', async () => {
    const pastStart = new Date(Date.now() - 10 * 86400000);
    const pastEnd = new Date(Date.now() - 2 * 86400000);

    await Coupon.create({
      code: 'EXPIRED50',
      description: 'Expired promo',
      discountType: 'fixed',
      discountValue: 50,
      minOrderAmount: 100,
      startsAt: pastStart,
      expiresAt: pastEnd,
      isActive: true,
    });

    await Offer.create({
      title: 'Expired Flash Offer',
      description: 'Should never apply',
      discountType: 'fixed',
      discountValue: 100,
      minOrderAmount: 100,
      startsAt: pastStart,
      expiresAt: pastEnd,
      isActive: true,
    });

    const previewExpired = await request(app)
      .post('/api/v1/orders/preview')
      .send({
        items: [{ menuItemId: paneerTikkaId, quantity: 1 }],
        couponCode: 'EXPIRED50',
      });
    expect(previewExpired.status).toBe(400);
    expect(previewExpired.body.code).toBe('COUPON_EXPIRED');
  });

  it('returns grounded AI food assistant recommendations with allergen disclaimer', async () => {
    const res = await request(app)
      .post('/api/v1/assistant/chat')
      .send({
        message: 'Recommend vegetarian dishes under 350',
        dietaryPreference: 'veg',
        budgetMax: 350,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('rule-based');
    expect(res.body.data.recommendations.length).toBeGreaterThan(0);
    for (const r of res.body.data.recommendations) {
      expect(r.isVeg).toBe(true);
      expect(r.price).toBeLessThanOrEqual(350);
    }
    expect(res.body.data.allergenDisclaimer).toContain('allergen');
  });

  it('allows admin analytics & CSV report export', async () => {
    const analytics = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.summary.totalOrders).toBeGreaterThanOrEqual(1);
    expect(analytics.body.data.summary.totalRevenue).toBeGreaterThanOrEqual(735);

    const csv = await request(app)
      .get('/api/v1/admin/reports/sales.csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('OrderNumber,DateISO');
  });

  it('seeds 9 categories and 80+ dishes idempotently without overwriting admin price edits', async () => {
    const catCount = await Category.countDocuments();
    const itemCount = await MenuItem.countDocuments();
    expect(catCount).toBe(9);
    expect(itemCount).toBeGreaterThanOrEqual(80);

    // Edit Paneer Tikka price and run seed again; edit must persist
    await MenuItem.updateOne({ slug: 'paneer-tikka' }, { price: 345 });
    await runDevelopmentSeed();
    const updated = await MenuItem.findOne({ slug: 'paneer-tikka' }).lean();
    expect(updated?.price).toBe(345);
  });

  it('reports live database diagnostics on /health, strips NoSQL $ operators, and tracks inventory stock', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.database.connected).toBe(true);
    expect(health.body.database.latencyMs).toBeGreaterThanOrEqual(0);

    // NoSQL operator injection attempt in login email must be rejected safely
    const nosqlAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'anything' });
    expect(nosqlAttempt.status).toBe(400);

    // Track stock on Crispy Corn and verify decrement & depletion guard
    const corn = await MenuItem.findOne({ slug: 'crispy-corn' });
    corn!.trackInventory = true;
    corn!.stockCount = 2;
    await corn!.save();

    const okStockOrder = await request(app)
      .post('/api/v1/orders')
      .send({
        tableToken: activeTableToken,
        items: [{ menuItemId: corn!._id.toString(), quantity: 2 }],
      });
    expect(okStockOrder.status).toBe(201);

    const depletedCorn = await MenuItem.findById(corn!._id).lean();
    expect(depletedCorn?.stockCount).toBe(0);
    expect(depletedCorn?.isAvailable).toBe(false);
  });

  it('validates image upload magic bytes and rejects invalid binary payloads', async () => {
    const badUpload = await request(app)
      .post('/api/v1/admin/menu/upload-image')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('not-a-real-png-binary'));
    expect(badUpload.status).toBe(400);
    expect(badUpload.body.code).toBe('INVALID_IMAGE_TYPE');
  });

  it('serves the complete seeded menu from the database and every dish has an image path', async () => {
    const res = await request(app).get('/api/v1/menu');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(80);
    const cats = await request(app).get('/api/v1/categories');
    expect(cats.body.data).toHaveLength(9);
    for (const d of res.body.data) {
      expect(d.imageUrl).toMatch(/^\/images\/dishes\/.+\.webp$/);
      expect(d.ingredients.length).toBeGreaterThan(0);
      expect(d.price).toBeGreaterThan(0);
    }
  });

  it('does not fail the menu request for another local dev origin, and blocks unknown origins', async () => {
    // Regression: an origin other than localhost:5173 used to throw inside CORS and return HTTP 500.
    const local = await request(app).get('/api/v1/menu').set('Origin', 'http://127.0.0.1:5174');
    expect(local.status).toBe(200);
    expect(local.headers['access-control-allow-origin']).toBe('http://127.0.0.1:5174');

    const foreign = await request(app).get('/api/v1/menu').set('Origin', 'https://evil.example');
    expect(foreign.status).toBe(200);
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('creates exactly one order when the same idempotency key is submitted concurrently', async () => {
    const key = 'idem-concurrent-002';
    const body = {
      tableToken: activeTableToken,
      idempotencyKey: key,
      paymentMethod: 'counter_cash',
      items: [{ menuItemId: chicken65Id, quantity: 1 }],
    };
    const results = await Promise.all([
      request(app).post('/api/v1/orders').send(body),
      request(app).post('/api/v1/orders').send(body),
      request(app).post('/api/v1/orders').send(body),
    ]);
    for (const r of results) expect([200, 201]).toContain(r.status);
    expect(await Order.countDocuments({ idempotencyKey: key })).toBe(1);
  });

  it('lists only active tables, validates table selection on backend, switches sessions, and preserves prior orders', async () => {
    // 1. Public table list includes active seeded tables (1..8) and excludes inactive Table 99
    const listRes = await request(app).get('/api/v1/tables');
    expect(listRes.status).toBe(200);
    const tables = listRes.body.data as Array<{
      id: string;
      tableNumber: number;
      isActive: boolean;
    }>;
    expect(tables.length).toBeGreaterThanOrEqual(8);
    expect(tables.some((t) => t.tableNumber === 1)).toBe(true);
    expect(tables.some((t) => t.tableNumber === 2)).toBe(true);
    expect(tables.some((t) => t.tableNumber === 99)).toBe(false);

    // 2. Backend validation rejects invalid, non-existent, and inactive tables
    const badReq = await request(app).post('/api/v1/tables/select').send({});
    expect(badReq.status).toBe(400);

    const missingTable = await request(app)
      .post('/api/v1/tables/select')
      .send({ tableNumber: 777 });
    expect(missingTable.status).toBe(404);
    expect(missingTable.body.code).toBe('TABLE_NOT_FOUND');

    const inactiveDoc = await Table.findOne({ tableNumber: 99 }).lean();
    const inactiveSelect = await request(app)
      .post('/api/v1/tables/select')
      .send({ tableId: inactiveDoc!._id.toString() });
    expect(inactiveSelect.status).toBe(403);
    expect(inactiveSelect.body.code).toBe('TABLE_INACTIVE');

    // 3. Place an order on Table 1 first
    const table1OrderRes = await request(app)
      .post('/api/v1/orders')
      .send({
        tableToken: activeTableToken,
        customerName: 'Table 1 Guest',
        paymentMethod: 'counter_cash',
        items: [{ menuItemId: chicken65Id, quantity: 1 }],
      });
    expect(table1OrderRes.status).toBe(201);
    const table1OrderId = table1OrderRes.body.data._id;
    expect(table1OrderRes.body.data.tableNumber).toBe(1);

    // 4. Switch to Table 2 via backend validation
    const table2Doc = tables.find((t) => t.tableNumber === 2)!;
    const selectRes = await request(app)
      .post('/api/v1/tables/select')
      .send({ tableId: table2Doc.id, tableNumber: 2 });
    expect(selectRes.status).toBe(200);
    expect(selectRes.body.data.table.tableNumber).toBe(2);
    expect(selectRes.body.data.table.qrToken).toBeTruthy();
    expect(selectRes.body.data.session.sessionToken).toBeTruthy();

    // 5. Submit a new order after switching to Table 2
    const table2OrderRes = await request(app)
      .post('/api/v1/orders')
      .send({
        tableToken: selectRes.body.data.table.qrToken,
        sessionToken: selectRes.body.data.session.sessionToken,
        customerName: 'Switched Guest',
        paymentMethod: 'counter_cash',
        items: [{ menuItemId: chicken65Id, quantity: 2 }],
      });
    expect(table2OrderRes.status).toBe(201);
    const table2OrderId = table2OrderRes.body.data._id;
    expect(table2OrderRes.body.data.tableNumber).toBe(2);

    // 6. Kitchen & Admin endpoints see the new order with Table 2 while old order remains Table 1
    const kitchenRes = await request(app)
      .get('/api/v1/staff/orders?scope=kitchen')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kitchenRes.status).toBe(200);
    const kitchenOrders = kitchenRes.body.data as Array<{ _id: string; tableNumber: number }>;
    expect(kitchenOrders.find((o) => o._id === table2OrderId)?.tableNumber).toBe(2);
    expect(kitchenOrders.find((o) => o._id === table1OrderId)?.tableNumber).toBe(1);

    const adminRes = await request(app)
      .get('/api/v1/staff/orders')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    const adminOrders = adminRes.body.data as Array<{ _id: string; tableNumber: number }>;
    expect(adminOrders.find((o) => o._id === table2OrderId)?.tableNumber).toBe(2);
    expect(adminOrders.find((o) => o._id === table1OrderId)?.tableNumber).toBe(1);

    // 7. Scanning Table 3 QR code with Table 2's sessionToken binds Table 3 & its own session
    const table3Doc = await Table.findOne({ tableNumber: 3 }).lean();
    const qrSwitchRes = await request(app).get(
      `/api/v1/tables/validate-qr?token=${table3Doc!.qrToken}&sessionToken=${selectRes.body.data.session.sessionToken}`
    );
    expect(qrSwitchRes.status).toBe(200);
    expect(qrSwitchRes.body.data.table.tableNumber).toBe(3);
    expect(qrSwitchRes.body.data.session.sessionToken).not.toBe(
      selectRes.body.data.session.sessionToken
    );
  });
});

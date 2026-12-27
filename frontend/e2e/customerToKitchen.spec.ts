import { expect, test } from '@playwright/test';

const API_URL = 'http://localhost:5055/api/v1';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@smartdine.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'SmartDineE2E!2026';
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR || 'test-results/screenshots';

test.describe('SmartDine End-to-End Customer to Kitchen Workflow', () => {
  test('verifies home page assets, rejects invalid QR, completes QR order, and advances in kitchen', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Load Home Page & check images load cleanly
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-home.png`, fullPage: false });

    const brokenImages = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.filter((img) => img.complete && img.naturalWidth === 0).map((i) => i.src);
    });
    expect(brokenImages).toEqual([]);

    // 2. Reject invalid QR token explicitly
    await page.goto('/menu?table=invalid-token-should-reject');
    await expect(page.getByRole('alert')).toContainText(/Invalid|inactive/i);

    // 3. Authenticate staff via API to fetch Table 1 QR token for E2E verification
    const loginRes = await request.post(`${API_URL}/auth/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(loginRes.ok()).toBeTruthy();
    const loginJson = await loginRes.json();
    const accessToken = loginJson.data.accessToken;

    const tablesRes = await request.get(`${API_URL}/admin/tables`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(tablesRes.ok()).toBeTruthy();
    const tablesJson = await tablesRes.json();
    const table1 = tablesJson.data.find((t: { tableNumber: number }) => t.tableNumber === 1);
    expect(table1).toBeTruthy();

    // 4. Scan Table 1 QR URL, verify expanded catalog, quick-view, add dish, checkout
    await page.goto(`/menu?table=${table1.qrToken}`);
    await expect(page.getByText(/Table Verified: Table 1/i)).toBeVisible();
    await expect(page.getByText(/Showing 82 dishes/i)).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-menu-qr.png`, fullPage: false });

    // Open Quick View modal on first dish and close it cleanly
    await page.getByRole('button', { name: /Quick view/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Close quick view' }).click();

    await page.getByRole('link', { name: /Paneer Tikka/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Paneer Tikka' })).toBeVisible();
    await page.getByLabel('Special Preparation Instructions').fill('Extra charred please');
    await page.getByRole('button', { name: /Add to Tray/i }).click();

    await page.getByRole('link', { name: /Checkout/i }).click();
    await expect(page.getByRole('heading', { name: 'Table Checkout' })).toBeVisible();

    await page.getByRole('button', { name: /Submit Order to Kitchen/i }).click();
    await expect(page.getByRole('heading', { name: 'Order Confirmed' })).toBeVisible();

    const orderTrackHref = await page
      .getByRole('link', { name: /Track Live Kitchen Status/i })
      .getAttribute('href');
    expect(orderTrackHref).toBeTruthy();

    await page.getByRole('link', { name: /Track Live Kitchen Status/i }).click();
    await expect(page.getByText('Pending').first()).toBeVisible();

    // 5. Log into Kitchen Display in same browser & progress order to Ready
    await page.goto('/staff/login');
    await page.getByPlaceholder('name@restaurant.com').fill(ADMIN_EMAIL);
    await page.getByPlaceholder('••••••••').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Sign In to Operations/i }).click();
    await page.waitForURL(/\/(admin|kitchen|waiter)/);

    await page.goto('/kitchen');
    await expect(page.getByText('SmartDine Kitchen Display')).toBeVisible();
    await expect(page.getByText('Extra charred please').first()).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-kitchen-kds.png`, fullPage: false });

    await page.getByRole('button', { name: /^Accept$/i }).first().click();
    await page.getByRole('button', { name: /Start Preparing/i }).first().click();
    await page.getByRole('button', { name: /Mark Ready to Serve/i }).first().click();

    // 6. Verify customer live tracking shows Ready
    await page.goto(orderTrackHref!);
    await expect(page.getByText('Ready').first()).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-order-tracking.png`, fullPage: false });

    // 6b. Check Admin Dashboard Overview
    await page.goto('/admin');
    await expect(page.getByText('Administration Overview')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/05-admin-overview.png`, fullPage: false });

    // 7. Mobile responsiveness overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/menu');
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);

    // Filter out expected intentional 404/401 API console errors from step 2 invalid token test
    const unexpectedErrors = consoleErrors.filter(
      (e) => !e.includes('404') && !e.includes('Failed to load resource')
    );
    expect(unexpectedErrors).toEqual([]);
  });
});

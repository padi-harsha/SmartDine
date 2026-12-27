import { defineConfig, devices } from '@playwright/test';

const E2E_API_PORT = '5055';
const E2E_WEB_PORT = '5179';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${E2E_WEB_PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npx --workspace=backend tsx src/server.ts',
      cwd: '..',
      url: `http://localhost:${E2E_API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'development',
        PORT: E2E_API_PORT,
        CLIENT_URL: `http://localhost:${E2E_WEB_PORT}`,
        CORS_ORIGINS: `http://localhost:${E2E_WEB_PORT}`,
        // Set E2E_MONGODB_URI (e.g. mongodb://127.0.0.1:27017/smartdine_e2e) to use a real MongoDB;
        // otherwise an in-memory MongoDB is downloaded and used.
        ...(process.env.E2E_MONGODB_URI
          ? { MONGODB_URI: process.env.E2E_MONGODB_URI, USE_IN_MEMORY_DB: 'false' }
          : { USE_IN_MEMORY_DB: 'true' }),
        SEED_DEV_STAFF: 'true',
        SEED_DEV_PASSWORD: process.env.E2E_ADMIN_PASSWORD || 'SmartDineE2E!2026',
      },
    },
    {
      command: `npx --workspace=frontend vite --port ${E2E_WEB_PORT}`,
      cwd: '..',
      url: `http://localhost:${E2E_WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        VITE_API_URL: `http://localhost:${E2E_API_PORT}/api/v1`,
        VITE_SOCKET_URL: `http://localhost:${E2E_API_PORT}`,
      },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});

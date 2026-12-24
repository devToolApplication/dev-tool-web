import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// E2E thật: app và service phải đang chạy, không mock, không bypass đăng nhập.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  testDir: './e2e-real',
  timeout: 60000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: process.env['E2E_APP_BASE_URL'] || 'http://localhost:4200',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});

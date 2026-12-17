import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = '**/tool-mcrs/v1/admin/token-clients';
const FAKE_TOKEN = 'FAKE.E2E.TOKEN-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const SHOTS = process.env['E2E_SHOT_DIR'];

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const inFiveMinutes = () => new Date(Date.now() + 300_000).toISOString();

async function mockApi(page: Page, counters: { gets: number; refreshes: number }): Promise<void> {
  await page.route(`${API}`, (route) =>
    route.fulfill({
      json: envelope([
        { clientId: 'tool-mcrs', status: 'OK', expiresAt: inFiveMinutes(), lastSuccessAt: new Date().toISOString() },
        { clientId: 'trade-bot-ai', status: 'ERROR', expiresAt: null, lastErrorAt: new Date().toISOString() },
      ]),
    }),
  );
  await page.route(`${API}/config`, (route) =>
    route.fulfill({
      json: envelope({
        tokenUri: 'https://keycloak.example/realms/r/protocol/openid-connect/token',
        timeoutMs: 5000,
        retryAttempts: 3,
        refreshSkewSeconds: 30,
        clients: [
          { clientId: 'tool-mcrs', secretConfigured: true },
          { clientId: 'trade-bot-ai', secretConfigured: true },
        ],
      }),
    }),
  );
  await page.route(`${API}/errors*`, (route) =>
    route.fulfill({
      json: envelope([{ at: new Date().toISOString(), clientId: 'trade-bot-ai', code: 'TOOL_02', message: 'Client bị từ chối', attempts: 1 }]),
    }),
  );
  await page.route(`${API}/*/token`, (route) => {
    counters.gets += 1;
    return route.fulfill({
      json: envelope({ clientId: 'tool-mcrs', accessToken: FAKE_TOKEN, tokenType: 'Bearer', issuedAt: new Date().toISOString(), expiresAt: inFiveMinutes(), expiresInSeconds: 300, fromCache: true }),
    });
  });
  await page.route(`${API}/*/token/refresh`, (route) => {
    counters.refreshes += 1;
    return route.fulfill({
      json: envelope({ clientId: 'tool-mcrs', accessToken: FAKE_TOKEN + '-NEW', tokenType: 'Bearer', issuedAt: new Date().toISOString(), expiresAt: inFiveMinutes(), expiresInSeconds: 300, fromCache: false }),
    });
  });
}

for (const vp of [{ name: '1440', width: 1440, height: 900 }, { name: '375', width: 375, height: 800 }]) {
  test.describe(`tool-mcrs kết nối và token · ${vp.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });

    test('hiển thị 2 client, cấu hình, lỗi gần đây; token ẩn mặc định; Hiện/Ẩn/Lấy token mới; không cuộn ngang', async ({ page }) => {
      const counters = { gets: 0, refreshes: 0 };
      await mockApi(page, counters);
      await page.goto(`/tool-mcrs/connection?${BYPASS}`);
      await page.waitForLoadState('networkidle');

      await expect(page.getByRole('heading', { name: 'Kết nối và token' }).first()).toBeVisible();
      await expect(page.getByTestId('tm-connection-client-tool-mcrs')).toBeVisible();
      await expect(page.getByTestId('tm-connection-client-trade-bot-ai')).toBeVisible();
      await expect(page.getByText('Client bị từ chối').first()).toBeVisible();
      if (vp.width >= 1024) await expect(page.getByText('TOOL_02').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(counters.gets).toBe(0);
      await expect(page.locator('body')).not.toContainText(FAKE_TOKEN);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/connection-${vp.name}-hidden.png`, fullPage: true });

      const box = page.getByTestId('tm-connection-token-tool-mcrs');
      await box.getByRole('button', { name: 'Hiện token' }).click();
      await expect(box).toContainText(FAKE_TOKEN);
      expect(counters.gets).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/connection-${vp.name}-revealed.png`, fullPage: true });

      await box.getByRole('button', { name: 'Ẩn token' }).click();
      await expect(page.locator('body')).not.toContainText(FAKE_TOKEN);

      await box.getByRole('button', { name: 'Hiện token' }).click();
      await box.getByRole('button', { name: 'Lấy token mới' }).click();
      await expect(box).toContainText(`${FAKE_TOKEN}-NEW`);
      expect(counters.refreshes).toBe(1);

      expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('FAKE.E2E.TOKEN');
    });
  });
}

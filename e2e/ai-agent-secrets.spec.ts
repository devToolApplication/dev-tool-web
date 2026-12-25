import { expect, test } from '@playwright/test';

const sampleSecrets = [
  { id: 'key-01', category: 'GOOGLE_TTS', code: 'project-a', name: 'Dự án A', enabled: true },
  { id: 'key-02', category: 'GOOGLE_TTS', code: 'project-b', name: 'Dự án B', enabled: true },
  { id: 'key-03', category: 'GOOGLE_TTS', code: 'project-c', name: 'Dự án C', enabled: true },
  { id: 'key-04', category: 'GOOGLE_TTS', code: 'project-d', name: 'Dự án D', enabled: false },
  { id: 'key-05', category: 'KEYCLOAK', code: 'dev_tool_m2m', name: 'Service m2m', enabled: true },
];

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`secret screen ${viewport.name} matches mock data without overflow`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.route('**/ai-agent-mcrs/v1/admin/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/ai-agent-secrets/categories')) {
        return route.fulfill({ json: { data: ['KEYCLOAK', 'GOOGLE_TTS'] } });
      }
      if (path.endsWith('/tts-keys')) {
        return route.fulfill({
          json: {
            data: [
              { id: 'key-01', used: 3, limit: 10, status: 'READY', resetAt: '2026-12-26T08:00:00Z' },
              { id: 'key-02', used: 10, limit: 10, status: 'EXHAUSTED', resetAt: '2026-12-26T08:00:00Z' },
              { id: 'key-03', used: 1, limit: 10, status: 'INVALID', resetAt: '2026-12-26T08:00:00Z' },
              { id: 'key-04', used: 0, limit: 10, status: 'DISABLED', resetAt: '2026-12-26T08:00:00Z' },
            ],
          },
        });
      }
      return route.fulfill({
        json: {
          data: {
            data: sampleSecrets,
            metadata: { currentPage: 0, size: 10, totalElements: sampleSecrets.length, totalPages: 1 },
          },
        },
      });
    });

    await page.goto('/ai-agent/secrets?dangerously-skip-permissions');
    await expect(page.getByRole('heading', { name: 'Secret', exact: true })).toBeVisible();
    await expect(page.getByText('Dự án A')).toBeVisible();
    await expect(page.locator('.chip__label:visible').filter({ hasText: 'Sẵn sàng' }).first()).toBeVisible();
    await expect(page.getByText('Service m2m')).toBeVisible();
    await expect(page.getByText('—').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `/tmp/ai-agent-secrets-${viewport.name}.png`, fullPage: true });
  });
}

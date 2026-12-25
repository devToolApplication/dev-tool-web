import { expect, test } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';

for (const vp of [{ name: '1440', width: 1440, height: 900 }, { name: '375', width: 375, height: 800 }]) {
  test.describe(`cài đặt · ${vp.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });

    test('mở từ menu tài khoản, đổi ngôn ngữ + theme, giữ nguyên sau khi tải lại, không cuộn ngang', async ({ page }) => {
      await page.goto(`/trade-bot/setups?${BYPASS}`);
      await page.waitForLoadState('networkidle');
      await page.getByLabel('Menu tài khoản').click();
      await page.locator('app-header').getByRole('button', { name: 'Cài đặt' }).click();
      await expect(page).toHaveURL(/\/settings/);

      await page.locator('st-language-setting').getByRole('button', { name: 'English', exact: true }).click();
      await page.locator('st-theme-setting').getByRole('button', { name: 'Dark', exact: true }).click();
      await expect(page.locator('app-page-header').getByRole('heading', { name: 'Settings', level: 1, exact: true }).first()).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');

      await page.goto(`/settings?${BYPASS}`);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('app-page-header').getByRole('heading', { name: 'Settings', level: 1, exact: true })).toBeVisible();
      await expect(page.locator('app-page-header app-breadcrumb')).toHaveCount(0);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('st-language-setting').getByRole('button', { name: 'English', exact: true })).toHaveAttribute('aria-pressed', 'true');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
}

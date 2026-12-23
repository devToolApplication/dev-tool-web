import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** E2E đợt chọn thay vì gõ tay: chạy trên dữ liệu mock tích hợp sẵn trong app (cờ `dangerously-skip-permissions`). */
const BYPASS = 'dangerously-skip-permissions';
const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 800 },
] as const;
const THEMES = ['light', 'dark'] as const;
const noHScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    test.describe(`${vp.name} · ${theme}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.addInitScript((t) => localStorage.setItem('app.theme', t), theme);
        await page.goto(`/trade-bot/instruments?${BYPASS}`);
        await page.waitForLoadState('networkidle');
      });

      test('Thêm coin: chọn mã từ danh sách gợi ý, nút Thêm bật và coin vào bảng', async ({ page }) => {
        await page.getByRole('button', { name: 'Thêm coin' }).first().click();
        const dlg = page.getByRole('dialog');
        await dlg.getByLabel('Mã cặp').first().fill('NEA');
        await dlg.getByRole('button', { name: 'NEARUSDT' }).click();
        const add = dlg.getByRole('button', { name: /Thêm|Lưu/ }).last();
        await expect(add).toBeEnabled();
        await add.click();
        await expect(dlg).toBeHidden({ timeout: 10_000 });
        await expect(page.getByText('NEARUSDT').first()).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });

      test('Thêm coin: đổi nguồn sang OANDA, chọn EUR_USD từ danh sách forex và thêm', async ({ page }) => {
        await page.getByRole('button', { name: 'Thêm coin' }).first().click();
        const dlg = page.getByRole('dialog');
        await dlg.getByLabel('Nguồn dữ liệu').first().click();
        await dlg.getByRole('button', { name: 'OANDA (Forex)' }).click();
        await dlg.getByLabel('Mã cặp').first().fill('EUR');
        await dlg.getByRole('button', { name: 'EUR_USD' }).click();
        const add = dlg.getByRole('button', { name: /Thêm|Lưu/ }).last();
        await expect(add).toBeEnabled();
        await add.click();
        await expect(dlg).toBeHidden({ timeout: 10_000 });
        await expect(page.getByText('EUR_USD').first()).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });

      test('Tải lại từ…: dùng bộ chọn ngày và nút nhanh, không có ô gõ YYYY-MM-DD', async ({ page }) => {
        await page.getByRole('button', { name: 'Tải lại từ…' }).first().click();
        const dlg = page.getByRole('dialog');
        await expect(dlg.getByPlaceholder('YYYY-MM-DD')).toHaveCount(0);
        await dlg.getByRole('button', { name: '3 tháng trước' }).click();
        const submit = dlg.getByRole('button', { name: 'Tải lại', exact: true });
        await expect(submit).toBeEnabled();
        expect(await noHScroll(page)).toBe(true);
      });

      test('Sửa phí: thêm thẻ bằng Enter thành chip', async ({ page }) => {
        await page.locator('tb-instruments-page app-table').getByRole('button', { name: /^Mở / }).first().click();
        await page.getByRole('button', { name: 'Sửa phí' }).first().click();
        const dlg = page.getByRole('dialog').filter({ has: page.getByLabel('Thẻ') });
        const tags = dlg.getByLabel('Thẻ').first();
        await tags.fill('moi-the');
        await tags.press('Enter');
        await expect(dlg.getByText('moi-the')).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });
    });
  }
}

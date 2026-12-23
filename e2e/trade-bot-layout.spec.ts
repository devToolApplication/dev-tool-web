import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** Chữ không được đè nhau / tràn khỏi ô: đo khung thật trong trình duyệt (jsdom không có bố cục). */
const BYPASS = 'dangerously-skip-permissions';
const open = async (page: Page, path: string) => {
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}${BYPASS}`);
  await page.waitForLoadState('networkidle');
};
const box = async (l: Locator) => (await l.boundingBox())!;

test.describe('Trade bot · bố cục chữ', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('sơ đồ điều kiện rỗng: câu thông báo không bị nhãn ô chọn bên dưới đè lên', async ({
    page,
  }) => {
    await open(page, '/trade-bot/setups/new');
    await page.locator('tb-setup-create-page app-quick-filters button').nth(1).click();
    const empty = await box(page.locator('app-condition-diagram [data-empty]'));
    const label = await box(page.locator('tb-condition-list app-select label').first());
    expect(label.y).toBeGreaterThanOrEqual(empty.y + empty.height);
  });

  test('tab Cấu hình: nhãn "Phiên bản" nằm trên một dòng', async ({ page }) => {
    await open(page, '/trade-bot/setups/SELL_RES_REJECT');
    await page.getByRole('tab', { name: 'Cấu hình' }).click();
    const label = page.locator('tb-setup-config-tab app-select label').first();
    await expect(label).toBeVisible();
    expect((await box(label)).height).toBeLessThan(24);
  });

  test('Chart: run đã chọn nằm gọn trong ô, không tràn sang nút bên cạnh', async ({ page }) => {
    await open(page, '/trade-bot/chart');
    const run = page.locator('tb-chart-page app-select.bar__run');
    await run.locator('button.peer').click();
    await run.locator('.app-scrollbar button').first().click();
    const value = run.locator('button.peer > span').first();
    await expect(value).toContainText('run');
    // Một dòng chữ text-sm cao 20px: cao hơn là đã bị xuống dòng và tràn khỏi ô.
    expect((await box(value)).height).toBeLessThan(30);
    expect((await box(run.locator('button.peer'))).height).toBeLessThan(48);
  });

  test('bảng Lệnh: mã coin không bị cắt, ngày vào lệnh không bị bẻ giữa chừng', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await open(page, '/trade-bot/runs/run_8f2?tab=trades');
    const rows = page.locator('tb-trades-tab .tbl__row');
    await expect(rows.first()).toBeVisible();
    // Cột 2 là coin, cột 3 là giờ vào lệnh; ô chữ bị cắt khi nội dung rộng hơn khung.
    const clipped = await rows
      .locator('.tbl__cell:nth-child(2)')
      .evaluateAll((cells) =>
        cells.filter((c) => c.scrollWidth > c.clientWidth).map((c) => c.textContent?.trim()),
      );
    expect(clipped).toEqual([]);
    const lines = await rows
      .first()
      .locator('.tbl__cell:nth-child(3)')
      .evaluate((c) => {
        const range = document.createRange();
        range.selectNodeContents(c);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      });
    expect(lines).toBeLessThanOrEqual(2);
  });
});

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** E2E tạo setup thủ công: chạy trên dữ liệu mock tích hợp sẵn (cờ `tradeBotMock`), ở 375px và 1440px. */
const BYPASS = 'dangerously-skip-permissions';
const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 800 },
] as const;
const noHScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const action = (page: Page, key: string) => page.locator(`[data-action="${key}"] button`);
/** Bước của form: 0 Chung, 1 Điều kiện, 2 Thoát lệnh, 3 Kiểm tra. */
const step = (page: Page, i: number) => page.locator('tb-setup-create-page app-quick-filters button').nth(i).click();

for (const vp of VIEWPORTS) {
  test.describe(`Tạo setup thủ công · ${vp.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });
    const open = async (page: Page, path: string) => {
      await page.goto(`${path}${path.includes('?') ? '&' : '?'}${BYPASS}`);
      await page.waitForLoadState('networkidle');
    };

    test('1. Từ danh sách mở Tạo thủ công; thiếu dữ liệu thì Lưu nháp bị khoá', async ({ page }) => {
      await open(page, '/trade-bot/setups');
      await action(page, 'create-manual').click();
      await expect(page).toHaveURL(/\/trade-bot\/setups\/new/);
      await expect(page.locator('tb-general-panel')).toBeVisible();
      await expect(action(page, 'save')).toBeDisabled();
      expect(await noHScroll(page)).toBe(true);
    });

    test('2. Điền chung, thêm điều kiện; Kiểm tra lỗi hiện đúng nút; sửa rồi Lưu nháp → điều hướng', async ({ page }) => {
      await open(page, '/trade-bot/setups/new');
      await page.locator('tb-general-panel input[type="text"]').first().fill('BAD_PARAM');
      await page.locator('tb-general-panel app-input-multi').click();
      await page.getByText('BTCUSDT', { exact: true }).click();
      await page.keyboard.press('Escape');
      await page.locator('tb-general-panel app-input-number input').first().fill('10');
      await step(page, 1);
      await page.locator('tb-condition-list app-select').click();
      await page.getByText('rsi_threshold', { exact: true }).click();
      await page.getByRole('button', { name: 'Thêm điều kiện' }).click();
      // Sơ đồ (≥1024px) phải vẽ nút của điều kiện vừa thêm, không kẹt ở trạng thái rỗng.
      if (vp.width >= 1024) await expect(page.locator('app-condition-diagram .node')).toHaveCount(2);
      // BE bắt buộc cắt lỗ, chốt lời, thoát theo thời gian, rào chắn và hạn tín hiệu: thiếu thì Lưu nháp bị khoá.
      await expect(action(page, 'save')).toBeDisabled();
      await step(page, 2);
      const pick = async (section: string, option: string) => {
        const select = page.locator(`[data-section="${section}"] app-select`);
        await expect(async () => {
          await select.click();
          await page.getByText(option, { exact: true }).first().click({ timeout: 2000 });
          await expect(select).toContainText(option, { timeout: 1000 });
        }).toPass();
      };
      await pick('stopLoss', 'ATR');
      await pick('takeProfit', 'RR');
      const fill = (section: string, name: string, v: string) => page.locator(`[data-section="${section}"] tb-param-field`).filter({ hasText: name }).locator('input').first().fill(v);
      // Loại đã chọn mà chưa có tham số bắt buộc thì BE từ chối → Lưu nháp vẫn khoá.
      await expect(action(page, 'save')).toBeDisabled();
      await fill('stopLoss', 'atrMult', '2');
      await fill('takeProfit', 'ratio', '2');
      await fill('timeExit', 'maxBars', '100');
      await fill('guards', 'minSlAtr', '0.5');
      await fill('guards', 'maxSlAtr', '3');
      await page.keyboard.press('Tab'); // ô số ghi giá trị khi rời ô
      await expect(action(page, 'save')).toBeEnabled();

      // BE từ chối một tham số → lỗi hiện kèm thông báo; đổi mã rồi kiểm tra lại thì qua.
      await action(page, 'check').click();
      await expect(page.locator('[data-node-issues]')).toBeVisible();
      await step(page, 1);
      // Chọn nút lỗi (qua danh sách) → thông báo của BE hiện ở bảng chi tiết, kèm chấm đỏ trên dòng.
      await page.getByRole('button', { name: 'Danh sách' }).click();
      await expect(page.locator('tb-condition-list [data-issue]').first()).toBeVisible();
      await page.locator('tb-condition-list .row-main').nth(1).click();
      await expect(page.getByText('period phải trong 2–50').first()).toBeVisible();
      await step(page, 0);
      await page.locator('tb-general-panel input[type="text"]').first().fill('E2E_MANUAL');
      await action(page, 'check').click();
      await expect(page.getByText(/80/).first()).toBeVisible();

      await action(page, 'save').click();
      await expect(page).toHaveURL(/\/trade-bot\/setups\/E2E_MANUAL/);
      expect(await noHScroll(page)).toBe(true);
    });

    test('3. Tab JSON hiện nháp và quay lại Form giữ nguyên', async ({ page }) => {
      await open(page, '/trade-bot/setups/new');
      await page.locator('tb-general-panel input[type="text"]').first().fill('JSON_SETUP');
      await page.getByRole('tab', { name: 'JSON' }).click();
      await expect(page.locator('.cm-content').first()).toContainText('JSON_SETUP');
      await page.getByRole('tab', { name: 'Form' }).click();
      await expect(page.locator('tb-general-panel input[type="text"]').first()).toHaveValue('JSON_SETUP');
      expect(await noHScroll(page)).toBe(true);
    });

    test('4. Nhân bản từ setup có sẵn: nháp nạp từ phiên bản, mã để trống', async ({ page }) => {
      await open(page, '/trade-bot/setups/SELL_RES_REJECT');
      await action(page, 'clone').click();
      await expect(page).toHaveURL(/\/trade-bot\/setups\/new\?.*from=SELL_RES_REJECT(%40|@)\d+/);
      await expect(page.locator('tb-general-panel')).toBeVisible();
      await expect(page.locator('tb-general-panel input[type="text"]').first()).toHaveValue('');
      await expect(page.locator('[data-clone-error]')).toHaveCount(0);
      expect(await noHScroll(page)).toBe(true);
    });
  });
}

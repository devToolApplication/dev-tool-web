import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** E2E đợt 2: chạy trên dữ liệu mock tích hợp sẵn trong app (cờ `tradeBotMock`); STOMP giả điều khiển qua `window.__tradeBotMock`. */
const BYPASS = 'dangerously-skip-permissions';
const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 800 },
] as const;
const THEMES = ['light', 'dark'] as const;
const noHScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const mock = (page: Page, fn: 'pushSignal' | 'disconnect' | 'reconnect') => page.evaluate((f) => (window as unknown as { __tradeBotMock: Record<string, () => void> }).__tradeBotMock[f](), fn);

const ALL_PAGES = ['/trade-bot/chart', '/trade-bot/signals', '/trade-bot/rules', '/trade-bot/experiments', '/trade-bot/instruments', '/trade-bot/operations', '/trade-bot/runs/compare?a=run_8f2&b=run_3ac'];

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    test.describe(`${vp.name} · ${theme}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.addInitScript((t) => localStorage.setItem('app.theme', t), theme);
      });
      const open = async (page: Page, path: string) => {
        await page.goto(`${path}${path.includes('?') ? '&' : '?'}${BYPASS}`);
        await page.waitForLoadState('networkidle');
      };

      test('1. Báo cáo run → Mở trên Chart → chart có lệnh của run; lọc Chỉ thua đổi URL', async ({ page }) => {
        await open(page, '/trade-bot/runs/run_8f2');
        await page.getByRole('button', { name: 'Mở trên Chart' }).or(page.getByRole('link', { name: 'Mở trên Chart' })).first().click();
        await expect(page).toHaveURL(/\/trade-bot\/chart\?.*runId=run_8f2/);
        await expect(page.locator('app-price-chart').first()).toBeVisible();
        await page.getByText('Chỉ thua').first().click();
        await expect(page).toHaveURL(/outcome=loss/);
        expect(await noHScroll(page)).toBe(true);
      });

      test('2. Rule nháp → Xem trên chart → Chạy xem trước → có số lần khớp; JSON lỗi → không chạy', async ({ page }) => {
        await open(page, '/trade-bot/rules');
        await page.getByRole('option').first().click();
        await page.getByRole('tab', { name: 'Xem trên chart' }).click();
        await page.getByRole('button', { name: 'Chạy xem trước' }).click();
        await expect(page.getByText(/lần khớp/i).first()).toBeVisible();
        // JSON lỗi → không chạy xem trước, hiện lỗi kèm số dòng.
        await page.getByRole('tab', { name: 'JSON' }).click();
        await page.locator('.cm-content').first().click();
        await page.keyboard.press('Control+A');
        await page.keyboard.insertText('{ "code": "X", "params": {');
        await page.getByRole('tab', { name: 'Xem trên chart' }).click();
        await page.getByRole('button', { name: 'Chạy xem trước' }).click();
        await expect(page.getByRole('alert').filter({ hasText: /dòng \d+:\d+/ }).first()).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });

      test('3. So sánh hai run → AI so sánh → khối nhận xét hiện', async ({ page }) => {
        await open(page, '/trade-bot/runs/compare?a=run_8f2&b=run_3ac');
        await page.getByRole('button', { name: /AI so sánh/ }).click();
        await expect(page.getByText(/nhận xét|Nhận xét/).first()).toBeVisible({ timeout: 20_000 });
        expect(await noHScroll(page)).toBe(true);
      });

      test('4. Tín hiệu: STOMP giả đẩy tín hiệu → có dữ liệu mới; ngắt → băng dự phòng; nối lại → ẩn', async ({ page }) => {
        await open(page, '/trade-bot/signals');
        await expect(page.getByText('Mất kết nối trực tiếp')).toBeHidden();
        await mock(page, 'pushSignal');
        await expect(page.locator('.is-new, [data-new="true"], tb-signal-history').first()).toBeVisible();
        await mock(page, 'disconnect');
        await expect(page.getByText(/Mất kết nối trực tiếp/)).toBeVisible();
        await mock(page, 'reconnect');
        await expect(page.getByText(/Mất kết nối trực tiếp/)).toBeHidden();
        expect(await noHScroll(page)).toBe(true);
      });

      test('Tín hiệu: dải đếm đúng và status tiếp tục ghi query param', async ({ page }) => {
        await open(page, '/trade-bot/signals');
        await expect(page.locator('app-page-header').getByRole('heading', { name: 'Tín hiệu', level: 1, exact: true })).toBeVisible();
        const openStats = page.locator('tb-open-signals app-stat-strip');
        await expect(openStats).toContainText('Đang mở');
        await expect(openStats).toContainText('Chờ vào lệnh');
        await page.getByRole('button', { name: 'Lọc' }).click();
        await page.getByRole('button', { name: 'Trạng thái' }).click();
        await page.getByRole('button', { name: 'Chạm TP', exact: true }).click();
        await expect(page).toHaveURL(/[?&]status=TP/);
      });

      test('Coin: chip lọc đồng bộ và nút Mở giữ aria label động', async ({ page }) => {
        await open(page, '/trade-bot/instruments');
        await expect(page.locator('app-page-header').getByRole('heading', { name: 'Coin và dữ liệu', level: 1, exact: true })).toBeVisible();
        const errorChip = page.getByRole('button', { name: 'Lỗi', exact: true });
        await errorChip.click();
        await expect(errorChip).toHaveAttribute('aria-pressed', 'true');
        const openAction = page.locator('tb-instruments-page button[aria-label^="Mở "]').first();
        await expect(openAction).toBeVisible();
        await openAction.click();
        await expect(page.locator('tb-instrument-detail').first()).toBeVisible();
      });

      test('Phiên thử nghiệm: ngày tạo theo dd/MM/yyyy HH:mm', async ({ page }) => {
        await open(page, '/trade-bot/experiments');
        await expect(page.locator('app-page-header').getByRole('heading', { name: 'Phiên thử nghiệm', level: 1, exact: true })).toBeVisible();
        if (vp.width >= 768) {
          await expect(page.locator('.tbl__row').first()).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);
        }
        expect(await noHScroll(page)).toBe(true);
      });

      test('5. AI soạn rule từ mô tả → mở bản nháp; Tạo phiên từ ý tưởng → mở chi tiết phiên', async ({ page }) => {
        await open(page, '/trade-bot/rules');
        await page.getByRole('button', { name: 'AI soạn từ mô tả' }).first().click();
        const dlg = page.getByRole('dialog');
        await dlg.getByLabel(/Mô tả/).first().fill('Vào lệnh bán khi giá chạm kháng cự và nến đảo chiều với volume tăng đột biến');
        await dlg.getByRole('button', { name: /Soạn|Bắt đầu|Tạo/ }).last().click();
        await expect(page).toHaveURL(/\/rules\/AI_DRAFT_/, { timeout: 20_000 });
        await open(page, '/trade-bot/experiments');
        await page.getByRole('button', { name: 'Tạo phiên từ ý tưởng' }).first().click();
        const d2 = page.getByRole('dialog');
        await d2.getByLabel(/Ý tưởng/).first().fill('Thử mean reversion trên H4 cho nhóm coin vốn hoá lớn');
        await d2.getByRole('button', { name: /Bắt đầu|Tạo|Chạy/ }).last().click();
        await expect(page).toHaveURL(/\/experiments\/exp_ai_/, { timeout: 20_000 });
        expect(await noHScroll(page)).toBe(true);
      });

      test('6. Coin: bật/tắt có xác nhận; API lỗi → công tắc trả về; gõ mã ngoài danh sách → nút Thêm khoá', async ({ page }) => {
        await open(page, '/trade-bot/instruments');
        const sw = page.getByRole('switch', { name: 'Bật DOGEUSDT' }).first();
        await expect(sw).toBeVisible();
        const before = await sw.getAttribute('aria-checked');
        await sw.click();
        await page.getByRole('alertdialog').getByRole('button').last().click();
        await expect(sw).toHaveAttribute('aria-checked', before ?? 'false', { timeout: 10_000 });
        await page.getByRole('button', { name: 'Thêm coin' }).first().click();
        const dlg = page.getByRole('dialog');
        await dlg.getByLabel('Mã cặp').first().fill('XXXXXX');
        await expect(dlg.getByText('Chọn mã từ danh sách')).toBeVisible();
        await expect(dlg.getByRole('button', { name: /Thêm|Lưu/ }).last()).toBeDisabled();
        await expect(dlg).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });

      test('7. Vận hành: thấy các khối và Huỷ run có xác nhận', async ({ page }) => {
        await open(page, '/trade-bot/operations');
        await expect(page.locator('tb-ops-websocket')).toBeVisible();
        await expect(page.locator('tb-ops-sync')).toBeVisible();
        await expect(page.locator('tb-ops-backfill')).toBeVisible();
        await expect(page.locator('tb-ops-backtest-queue')).toBeVisible();
        const cancel = page.locator('tb-ops-backtest-queue').getByRole('button', { name: 'Huỷ' });
        await expect(cancel.first()).toBeVisible();
        const before = await cancel.count();
        await cancel.first().click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Huỷ' }).last().click();
        // BE chỉ trả run đang chờ/đang chạy nên run đã huỷ rời hàng đợi.
        await expect(cancel).toHaveCount(before - 1, { timeout: 15_000 });
        expect(await noHScroll(page)).toBe(true);
      });

      test('8. Không cuộn ngang ở mọi màn đợt 2', async ({ page }) => {
        for (const path of ALL_PAGES) {
          await open(page, path);
          expect(await noHScroll(page), path).toBe(true);
        }
      });
    });
  }
}

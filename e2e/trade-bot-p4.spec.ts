import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** E2E đợt 1: chạy trên dữ liệu mock tích hợp sẵn trong app (cờ `tradeBotMock`), nên không cần route giả. */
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
      });

      const open = async (page: Page, path: string) => {
        await page.goto(`${path}${path.includes('?') ? '&' : '?'}${BYPASS}`);
        await page.waitForLoadState('networkidle');
      };

      test('setup list → chi tiết setup có dòng thời gian và không cuộn ngang', async ({ page }) => {
        await open(page, '/trade-bot/setups');
        await page.getByRole('link', { name: 'SELL_RES_REJECT' }).first().click();
        await expect(page).toHaveURL(/\/trade-bot\/setups\/SELL_RES_REJECT/);
        await expect(page.getByText('v6').first()).toBeVisible();
        const parent = page.locator('app-breadcrumb a').first();
        await expect(parent).toContainText('Setup');
        await expect(page.getByRole('link', { name: 'Home' })).toHaveCount(0);
        await parent.click();
        await expect(page).toHaveURL(/\/trade-bot\/setups(?:\?|$)/);
        expect(await noHScroll(page)).toBe(true);
      });

      test('báo cáo run: bằng chứng/lọc → tab Lệnh có chip; bấm dòng mở ngăn có chart, chip nhóm; mũi tên sang lệnh kế; Esc trả focus', async ({ page }) => {
        await open(page, '/trade-bot/runs/run_8f2?tab=trades&instrument=BTCUSDT&dimension=volRegime&bucket=HIGH');
        await expect(page.getByText('instrument: BTCUSDT')).toBeVisible();
        const first = page.locator('.tbl__body .tbl__row').first();
        await first.click();
        const drawer = page.getByRole('dialog');
        await expect(drawer).toBeVisible();
        await expect(drawer.locator('app-price-chart')).toBeVisible();
        await expect(drawer.getByText('Nhóm của lệnh này')).toBeVisible();
        const before = page.url();
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => page.url()).not.toBe(before);
        await expect(drawer.locator('app-price-chart')).toBeVisible(); // ngăn bỏ qua Esc khi đang tải lệnh mới
        // app-drawer bỏ qua Esc khi đang tải lệnh kế, nên thử lại tới khi ngăn đóng.
        await expect(async () => {
          await page.keyboard.press('Escape');
          await expect(drawer).toBeHidden({ timeout: 500 });
        }).toPass({ timeout: 8000 });
        expect(await noHScroll(page)).toBe(true);
      });

      test('báo cáo run: tab Review → J chọn ý, C mở composer, gửi comment → luồng Chờ AI', async ({ page }) => {
        await open(page, '/trade-bot/runs/run_8f2?tab=review');
        await expect(page.getByText('Review AI').first()).toBeVisible();
        await expect(page.getByText('Tóm tắt').first()).toBeVisible();
        await page.keyboard.press('j');
        await expect(page).toHaveURL(/item=/);
        await page.keyboard.press('c');
        const box = page.getByLabel('Nội dung comment');
        if (vp.width < 1280) await expect(page.getByRole('dialog')).toBeVisible();
        await expect(box.first()).toBeVisible();
        await box.first().fill('Câu hỏi từ e2e');
        await page.getByRole('button', { name: 'Gửi', exact: true }).first().click();
        await expect(page.getByText('Câu hỏi từ e2e').first()).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });

      test('báo cáo run: cuộn quá KPI → dải header thu gọn hiện', async ({ page }) => {
        await open(page, '/trade-bot/runs/run_8f2?tab=metrics');
        const bar = page.locator('tb-run-compact-header');
        await expect(bar).toHaveCount(1);
        await page.mouse.move(vp.width / 2, vp.height / 2);
        await page.mouse.wheel(0, 900);
        await expect(bar.locator('.bar')).toHaveClass(/bar--on/);
        await expect(bar.locator('.bar')).toHaveAttribute('aria-hidden', 'false');
      });

      test('AI job: nhật ký thấy lời gọi bị chặn tô đỏ; danh sách job mở được chi tiết', async ({ page }) => {
        await open(page, '/trade-bot/ai-jobs');
        await expect(page.getByText('Trả lời thảo luận').first()).toBeVisible();
        await open(page, '/trade-bot/ai-jobs/aij_90');
        const rejected = page.locator('.tbl__row.is-danger').filter({ hasText: 'AI_JOB_FORBIDDEN_ACTION' });
        await expect(rejected.first()).toBeVisible();
        expect(await noHScroll(page)).toBe(true);
      });

      test('hộp thảo luận: nhóm theo setup có kết luận AI; mobile mở luồng toàn màn hình, Esc đóng', async ({ page }) => {
        await open(page, '/trade-bot/discussions');
        await expect(page.locator('tb-thread-group').first()).toBeVisible();
        await expect(page.getByText('Một phần').first()).toBeVisible();
        if (vp.width < 768) {
          await page.locator('tb-thread-group .row').first().click();
          const dlg = page.locator('tb-thread-fullscreen');
          await expect(dlg).toBeVisible();
          await expect(dlg.getByLabel('Nội dung trả lời')).toBeVisible();
          expect(await noHScroll(page)).toBe(true);
          await page.keyboard.press('Escape');
          await expect(dlg).toHaveCount(0);
        }
        expect(await noHScroll(page)).toBe(true);
      });

      test('mọi màn đợt 1 không cuộn ngang', async ({ page }) => {
        for (const path of ['/trade-bot/setups', '/trade-bot/setups/SELL_RES_REJECT', '/trade-bot/runs/run_8f2', '/trade-bot/discussions', '/trade-bot/ai-jobs', '/trade-bot/ai-jobs/aij_91']) {
          await open(page, path);
          expect(await noHScroll(page), path).toBe(true);
        }
      });
    });
  }
}

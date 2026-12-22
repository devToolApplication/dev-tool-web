import { expect, test, type Page } from '@playwright/test';

// Chế độ bỏ đăng nhập không có token nên WebSocket không nối; E2E này kiểm phần REST của chuông.
const BYPASS = 'dangerously-skip-permissions';
const API = '**/tool-mcrs/v1/admin/notifications';
const SHOTS = process.env['E2E_SHOT_DIR'];

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const row = {
  id: 'n1',
  source: 'novel-translate-service',
  type: 'novel.translation.finished',
  resource: { kind: 'translation.pipeline', id: 'p1' },
  severity: 'success',
  titleKey: 'notification.translation.finished',
  params: { chapter: '12' },
  link: '/settings',
  createdAt: '2026-12-22T01:00:00Z',
  read: false,
};

async function mockApi(page: Page, calls: string[]): Promise<void> {
  await page.route(`${API}**`, (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/notifications/, '');
    calls.push(`${route.request().method()} ${path}`);
    if (path === '/unread-count') return route.fulfill({ json: envelope({ count: 1 }) });
    if (path === '') {
      return route.fulfill({
        json: envelope({ data: [row], metadata: { currentPage: 0, size: 20, totalElements: 1, totalPages: 1 } }),
      });
    }
    return route.fulfill({ json: { status: 200 } });
  });
}

for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
  test(`chuông thông báo ở ${viewport.width}px`, async ({ page }) => {
    const calls: string[] = [];
    await page.setViewportSize(viewport);
    await mockApi(page, calls);
    await page.goto(`/?${BYPASS}=true`);

    const bell = page.getByRole('button', { name: 'Mở thông báo' });
    await expect(bell).toBeVisible();
    await expect(page.locator('app-notification-bell')).toContainText('1');
    await bell.click();
    const item = page.getByRole('button', { name: /Đã dịch xong chương 12/ });
    await expect(item).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/notification-${viewport.width}.png` });

    await item.click();
    await expect(page).toHaveURL(/settings/);
    expect(calls).toContain('POST /n1/read');
  });
}

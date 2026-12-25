import { expect, test } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = 'http://localhost:31040/novel-translate-service/v1';
const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 375, height: 800 },
]) {
  test(`Dịch truyện filters · ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route(`${API}/novels`, (route) =>
      route.fulfill({
        json: envelope([
          {
            id: 'review',
            title: 'Truyện cần duyệt',
            sourceLanguage: 'zh-CN',
            targetLanguage: 'vi',
            chapterCount: 3,
            statusCounts: { NEEDS_REVIEW: 2 },
          },
          {
            id: 'clear',
            title: 'Truyện ổn',
            sourceLanguage: 'zh-CN',
            targetLanguage: 'vi',
            chapterCount: 2,
            statusCounts: {},
          },
        ]),
      }),
    );
    await page.route(`${API}/genres`, (route) => route.fulfill({ json: envelope([]) }));
    await page.route(`${API}/source/piaotia/**`, (route) => route.fulfill({ json: envelope([]) }));

    await page.goto(`/novel-translate/novels?${BYPASS}`);
    await expect(page.locator('app-page-header').getByRole('heading', { name: 'Danh sách tiểu thuyết', level: 1, exact: true })).toBeVisible();
    const review = page.getByRole('button', { name: /Cần duyệt/ });
    await expect(review).toContainText('1');
    await review.click();
    await expect(page.getByText('Truyện cần duyệt')).toBeVisible();
    await expect(page.getByText('Truyện ổn')).toHaveCount(0);

    await page.goto(`/novel-translate/source-search?${BYPASS}`);
    await expect(page.locator('app-page-header').getByRole('heading', { name: 'Tìm nguồn truyện', level: 1, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Lọc' }).click();
    const status = page.getByRole('button', { name: 'Trạng thái' });
    const sort = page.getByRole('button', { name: 'Sắp xếp' });
    await expect(status).toBeVisible();
    await expect(sort).toBeVisible();
    await page
      .getByRole('textbox', { name: 'Nhập tên truyện hoặc tác giả (tiếng Trung)' })
      .fill('测试');
    await page.getByRole('button', { name: 'Tìm', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Huyền huyễn' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(status).toBeDisabled();
    await expect(sort).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

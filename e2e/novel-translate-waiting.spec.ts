import { expect, test } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = 'http://localhost:31040/novel-translate-service/v1';
const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 375, height: 800 },
]) {
  test(`waiting chapter actions · ${viewport.width}px`, async ({ page }) => {
    const sent: string[] = [];
    await page.setViewportSize(viewport);
    await page.route(`${API}/**`, async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname.replace('/novel-translate-service/v1', '');
      if (request.method() === 'POST') sent.push(`${request.method()} ${path}`);

      const data = (() => {
        if (path === '/novels/n1') {
          return {
            id: 'n1',
            title: 'Truyện chờ model',
            sourceLanguage: 'zh-CN',
            targetLanguage: 'vi',
            genreIds: [],
          };
        }
        if (path === '/novels/n1/chapter-status') {
          return {
            data: [
              {
                chapterId: 'c1',
                title: 'Chương đang chờ',
                position: 1,
                segmentCount: 1,
                state: 'TRANSLATING',
                stepName: 'Chấm',
                waiting: {
                  stepName: 'Chấm',
                  reason: 'MODEL_UNAVAILABLE',
                  until: '2030-01-02T14:30:00.000Z',
                },
                issueCount: 0,
                hasTranslation: true,
              },
            ],
            metadata: { currentPage: 0, size: 20, totalElements: 1, totalPages: 1 },
          };
        }
        if (path === '/novels/n1/audio') return { items: [] };
        return [];
      })();

      await route.fulfill({ json: envelope(data) });
    });

    await page.goto(`/novel-translate/novels/n1?${BYPASS}`);
    await expect(page.getByText('Chờ model', { exact: true })).toBeVisible();
    await expect(page.getByText('Chấm', { exact: true })).toBeVisible();
    await expect(page.getByText(/thử lại lúc/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    await page.getByRole('button', { name: 'Thử ngay' }).click();
    await expect.poll(() => sent).toEqual(['POST /novels/n1/chapters/c1/waiting/retry']);

    await page.getByRole('button', { name: 'Dừng chờ' }).click();
    const dialog = page.locator('app-confirm-dialog-host').getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Dừng chờ' }).click();
    await expect
      .poll(() => sent)
      .toEqual([
        'POST /novels/n1/chapters/c1/waiting/retry',
        'POST /novels/n1/chapters/c1/waiting/stop',
      ]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

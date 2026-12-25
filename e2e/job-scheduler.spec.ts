import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = '**/job-service/v1/admin/job-configs**';

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const pageData = {
  data: [
    {
      code: 'job-a',
      name: 'Job A',
      description: '',
      cron: '* * * * *',
      timezone: 'Asia/Ho_Chi_Minh',
      enabled: false,
      target: { kind: 'URL', method: 'POST', url: 'https://example.test', headers: {}, body: {}, timeoutMs: 30000 },
      auth: { type: 'NONE' },
    },
  ],
  metadata: { currentPage: 0, size: 10, totalElements: 1, totalPages: 1 },
};

async function mockApi(page: Page, requests: URL[]): Promise<void> {
  await page.route(API, (route) => {
    requests.push(new URL(route.request().url()));
    return route.fulfill({ json: envelope(pageData) });
  });
}

for (const viewport of [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 800 },
]) {
  test(`job scheduler chip enabled · ${viewport.name}`, async ({ page }) => {
    const requests: URL[] = [];
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockApi(page, requests);
    await page.goto(`/job-scheduler/jobs?enabled=false&${BYPASS}`);
    await expect(page.getByText('Job A')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Đang tắt', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Đang bật', exact: true }).click();
    await expect.poll(() => requests.at(-1)?.searchParams.get('enabled')).toBe('true');
    expect(requests.at(-1)?.searchParams.get('page')).toBe('0');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`service targets chip enabled · ${viewport.name}`, async ({ page }) => {
    const requests: URL[] = [];
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.route('**/job-service/v1/admin/service-targets**', (route) => {
      requests.push(new URL(route.request().url()));
      return route.fulfill({
        json: envelope({
          data: [{ code: 'svc-a', name: 'Service A', baseUrl: 'https://service.test', enabled: true, auth: { type: 'NONE' } }],
          metadata: { currentPage: 0, size: 10, totalElements: 1, totalPages: 1 },
        }),
      });
    });
    await page.goto(`/job-scheduler/services?enabled=false&keyword=Service&${BYPASS}`);
    await expect(page.getByText('Service A')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Đã tắt', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Đang bật', exact: true }).click();
    await expect.poll(() => requests.at(-1)?.searchParams.get('enabled')).toBe('true');
    await expect.poll(() => requests.at(-1)?.searchParams.get('keyword')).toBe('Service');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`job scheduler lỗi kiểm tra service · ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.route('**/job-service/v1/admin/service-targets**', (route) => {
      const method = route.request().method();
      return route.fulfill({
        json: envelope(
          method === 'POST'
            ? { ok: false, status: null, latencyMs: 0, error: 'offline' }
            : {
                data: [
                  {
                    code: 'svc-a',
                    name: 'Service A',
                    baseUrl: 'https://service.test',
                    enabled: true,
                    auth: { type: 'NONE' },
                  },
                ],
                metadata: { currentPage: 0, size: 10, totalElements: 1, totalPages: 1 },
              },
        ),
      });
    });
    await page.goto(`/job-scheduler/services?${BYPASS}`);
    await expect(page.getByText('Service A')).toBeVisible();
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
    await expect(page.locator('.stat__value--danger')).toContainText('1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const SHOTS = process.env['E2E_SHOT_DIR'];

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const paged = (data: unknown[]) =>
  envelope({
    data,
    metadata: { currentPage: 0, size: 10, totalElements: data.length, totalPages: 1 },
  });

const files = [
  {
    id: 'f1',
    storageId: 's1',
    fileName: 'chuong-012-audio.mp3',
    mimeType: 'audio/mpeg',
    size: 4_404_019,
    createdAt: '2026-12-24T02:00:00Z',
  },
  {
    id: 'f2',
    storageId: 's1',
    fileName: 'bia-truyen-dat-hoang-toan-cau.webp',
    mimeType: 'image/webp',
    size: 190_464,
    createdAt: '2026-12-23T09:00:00Z',
  },
  {
    id: 'f3',
    storageId: 's2',
    fileName: 'thuat-ngu.json',
    mimeType: 'application/json',
    createdAt: '2026-12-20T09:00:00Z',
  },
];
const storages = [
  {
    id: 's1',
    name: 'Pinata chính',
    description: 'Ảnh bìa và audio truyện',
    storageType: 'PINATA',
    defaultActive: true,
    status: 'ACTIVE',
    apiDomain: 'https://api.pinata.cloud',
    apiPath: '/pinning/pinFileToIPFS',
    metadata: [
      { key: 'API_KEY', type: 'SECRET', value: 'k1' },
      { key: 'WEB_VIEW_URL', type: 'CONFIG', value: 'https://gateway.pinata.cloud/ipfs' },
    ],
  },
  { id: 's2', name: 'Pinata dự phòng', storageType: 'PINATA', status: 'INACTIVE', metadata: [] },
];
const secrets = [
  { id: 'k1', name: 'Pinata API key', category: 'PINATA', code: 'API_KEY', status: 'ACTIVE' },
];

async function mockApi(page: Page, calls: string[]): Promise<void> {
  await page.route('**/file-mcrs/v1/**', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^.*\/file-mcrs\/v1/, '');
    calls.push(`${req.method()} ${path}${url.search}`);
    if (req.method() !== 'GET') return route.fulfill({ json: envelope(null) });
    if (path === '/admin/upload-files') return route.fulfill({ json: paged(files) });
    if (path === '/admin/upload-storages') return route.fulfill({ json: paged(storages) });
    if (path === '/admin/storage-secrets') return route.fulfill({ json: paged(secrets) });
    return route.fulfill({
      status: 404,
      json: { errorCode: 'COMMON_404', errorMessage: 'Không tìm thấy' },
    });
  });
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

for (const vp of [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 800 },
]) {
  test.describe(`file · ${vp.name}`, () => {
    let calls: string[];
    test.beforeEach(async ({ page }) => {
      calls = [];
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await mockApi(page, calls);
    });

    const open = async (page: Page, path: string) => {
      await page.goto(`/file/${path}?${BYPASS}`);
      await page.waitForLoadState('networkidle');
    };
    const noOverflow = (page: Page) =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    test('danh sách file, lọc, chi tiết, tải lên, xoá', async ({ page }) => {
      await open(page, 'files');
      await expect(page.getByText('chuong-012-audio.mp3')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Chép link', exact: true })).toHaveCount(3);
      await expect(page.getByRole('button', { name: 'Tải về', exact: true })).toHaveCount(3);
      expect(await noOverflow(page)).toBe(true);
      await shot(page, `files-${vp.name}`);

      await page.getByRole('button', { name: 'Audio', exact: true }).click();
      await expect.poll(() => calls.some((c) => c.includes('mimeType=audio'))).toBe(true);

      await page.getByText('bia-truyen-dat-hoang-toan-cau.webp').click();
      await expect(page.getByText('Link công khai: ai có link đều xem được.')).toBeVisible();
      await shot(page, `file-detail-${vp.name}`);
      const close = await page.locator('.app-drawer__header button').last().boundingBox();
      expect((close?.x ?? 0) + (close?.width ?? 0)).toBeLessThanOrEqual(vp.width - 8);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Tải file lên' }).click();
      await page
        .locator('input[type=file]')
        .setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
      await shot(page, `file-upload-${vp.name}`);
      await page.getByRole('button', { name: 'Tải lên', exact: true }).click();
      await expect.poll(() => calls.some((c) => c.startsWith('POST /upload'))).toBe(true);
      await expect(page.getByText('Đã tải lên a.txt')).toBeVisible();

      await page.getByRole('row', { name: /chuong-012-audio\.mp3/ }).getByRole('button', { name: 'Xoá', exact: true }).click();
      await shot(page, `file-delete-${vp.name}`);
      await page
        .locator('app-confirm-dialog-host')
        .getByRole('button', { name: 'Xoá', exact: true })
        .click();
      await expect.poll(() => calls.includes('DELETE /admin/upload-files/f1')).toBe(true);
    });

    test('kho lưu trữ và secret', async ({ page }) => {
      await open(page, 'storages');
      await expect(page.getByText('Pinata chính')).toBeVisible();
      expect(await noOverflow(page)).toBe(true);
      await shot(page, `storages-${vp.name}`);
      await page.getByText('Pinata chính').click();
      await expect(page.getByText('Khoá cấu hình')).toBeVisible();
      await shot(page, `storage-form-${vp.name}`);
      await page.getByRole('button', { name: 'Lưu', exact: true }).click();
      await expect.poll(() => calls.includes('PUT /admin/upload-storages/s1')).toBe(true);
      await page.keyboard.press('Escape');
      await page.getByRole('row', { name: /Pinata chính/ }).getByRole('button', { name: 'Xoá', exact: true }).click();
      await expect(page.locator('app-confirm-dialog-host')).toContainText('Xoá kho?');
      await page
        .locator('app-confirm-dialog-host')
        .getByRole('button', { name: 'Giữ lại', exact: true })
        .click();
      expect(calls).not.toContain('DELETE /admin/upload-storages/s1');

      await open(page, 'secrets');
      await expect(page.getByText('Pinata API key')).toBeVisible();
      await page.getByRole('row', { name: /Pinata API key/ }).getByRole('button', { name: 'Xoá', exact: true }).click();
      await expect(page.locator('app-confirm-dialog-host')).toContainText('Xoá secret?');
      await page
        .locator('app-confirm-dialog-host')
        .getByRole('button', { name: 'Giữ lại', exact: true })
        .click();
      expect(calls).not.toContain('DELETE /admin/storage-secrets/k1');
      expect(await noOverflow(page)).toBe(true);
      await shot(page, `secrets-${vp.name}`);
      await page.getByText('Pinata API key').click();
      await expect(page.getByText('Để trống để giữ giá trị cũ')).toBeVisible();
      await shot(page, `secret-form-${vp.name}`);
    });
  });
}

import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = '**/tool-mcrs/v1/admin/credentials';
const FAKE_PASSWORD = 'E2E-FAKE-Passw0rd!';
const FAKE_NOTE = 'E2E ghi chú giả';
const SHOTS = process.env['E2E_SHOT_DIR'];

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const rows = [
  { id: 'c1', title: 'GitHub tổ chức', site: 'github.com', username: 'ops-admin', hasTotp: true, updatedAt: '2026-12-16T03:00:00Z' },
  { id: 'c2', title: null, site: 'hub.docker.com', username: 'lamld2510', hasTotp: false, updatedAt: '2026-12-02T03:00:00Z' },
];

interface Counters { password: number; totp: number; deleted: number; created: unknown }

async function mockApi(page: Page, counters: Counters): Promise<void> {
  await page.route(`${API}**`, (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^.*\/credentials/, '');
    if (req.method() === 'GET' && path === '') {
      const q = url.searchParams.get('q')?.toLowerCase() ?? '';
      const data = rows.filter((r) => !q || `${r.title} ${r.site} ${r.username}`.toLowerCase().includes(q));
      return route.fulfill({ json: envelope({ data, metadata: { currentPage: 0, size: 10, totalElements: data.length, totalPages: 1 } }) });
    }
    if (req.method() === 'POST' && path === '') {
      counters.created = req.postDataJSON();
      return route.fulfill({ json: envelope({ id: 'c3', site: 'example.com', username: 'new', version: 0 }) });
    }
    if (req.method() === 'GET' && path === '/c1') {
      return route.fulfill({ json: envelope({ ...rows[0], hasNote: true, version: 1 }) });
    }
    if (req.method() === 'GET' && path === '/c1/password') {
      counters.password += 1;
      return route.fulfill({ json: envelope({ password: FAKE_PASSWORD }) });
    }
    if (req.method() === 'GET' && path === '/c1/note') return route.fulfill({ json: envelope({ note: FAKE_NOTE }) });
    if (req.method() === 'GET' && path === '/c1/totp') {
      counters.totp += 1;
      return route.fulfill({ json: envelope({ code: '482913', secondsRemaining: 20, period: 30 }) });
    }
    if (req.method() === 'DELETE' && path === '/c1') {
      counters.deleted += 1;
      return route.fulfill({ status: 204, body: '' });
    }
    return route.fulfill({ status: 404, json: { errorCode: 'TOOL_04', errorMessage: 'Không tìm thấy' } });
  });
}

for (const vp of [{ name: '1440', width: 1440, height: 900 }, { name: '375', width: 375, height: 800 }]) {
  test.describe(`tool-mcrs tài khoản · ${vp.name}`, () => {
    let counters: Counters;
    test.beforeEach(async ({ page }) => {
      counters = { password: 0, totp: 0, deleted: 0, created: null };
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await mockApi(page, counters);
      await page.goto(`/tool-mcrs/credentials?${BYPASS}`);
      await page.waitForLoadState('networkidle');
    });

    test('danh sách ẩn bí mật, tìm kiếm, không cuộn ngang', async ({ page }) => {
      await expect(page.getByRole('heading', { name: 'Tài khoản' }).first()).toBeVisible();
      await expect(page.getByText('GitHub tổ chức').first()).toBeVisible();
      await expect(page.getByText('hub.docker.com').first()).toBeVisible();
      await expect(page.locator('body')).not.toContainText(FAKE_PASSWORD);
      expect(counters.password).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/credentials-${vp.name}-list.png`, fullPage: true });

      await page.getByPlaceholder('Tên, trang web hoặc tài khoản').first().fill('docker');
      await expect(page.getByText('GitHub tổ chức')).toHaveCount(0);
      await expect(page.getByText('hub.docker.com').first()).toBeVisible();
    });

    test('xem chi tiết: hiện/ẩn mật khẩu, mã 2FA, ghi chú; không lưu vào storage', async ({ page }) => {
      await page.getByRole('button', { name: 'Xem' }).first().click();
      const pw = page.getByTestId('tm-secret-password');
      await expect(pw).toBeVisible();
      await expect(pw).not.toContainText(FAKE_PASSWORD);
      await pw.getByRole('button', { name: 'Hiện mật khẩu' }).click();
      await expect(pw).toContainText(FAKE_PASSWORD);
      expect(counters.password).toBe(1);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/credentials-${vp.name}-detail.png`, fullPage: true });
      await pw.getByRole('button', { name: 'Ẩn' }).click();
      await expect(pw).not.toContainText(FAKE_PASSWORD);

      const totp = page.getByTestId('tm-secret-totp');
      await totp.getByRole('button', { name: 'Lấy mã' }).click();
      await expect(totp).toContainText('482913');
      expect(counters.totp).toBe(1);

      const note = page.getByTestId('tm-secret-note');
      await note.getByRole('button', { name: 'Hiện ghi chú' }).click();
      await expect(note).toContainText(FAKE_NOTE);

      expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('E2E-FAKE');
    });

    test('thêm tài khoản: kiểm tra bắt buộc rồi gửi đúng body', async ({ page }) => {
      await page.getByTestId('tm-credential-add').click();
      await page.getByTestId('tm-credential-save').click();
      expect(counters.created).toBeNull();
      await expect(page.getByText('Nhập tài khoản.').first()).toBeVisible();

      await page.getByLabel('Trang web').fill('https://example.com');
      await page.getByLabel('Tài khoản', { exact: true }).fill('new');
      await page.getByLabel('Mật khẩu').first().fill('pw-12345');
      if (SHOTS) await page.waitForTimeout(400);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/credentials-${vp.name}-form.png`, fullPage: true });
      await page.getByTestId('tm-credential-save').click();
      await expect.poll(() => counters.created).toEqual({ site: 'https://example.com', username: 'new', password: 'pw-12345' });
    });

    test('xóa có xác nhận', async ({ page }) => {
      await page.getByRole('button', { name: 'Xem' }).first().click();
      await page.getByTestId('tm-credential-delete').click();
      await page.getByRole('button', { name: 'Xóa' }).last().click();
      await expect.poll(() => counters.deleted).toBe(1);
    });
  });
}

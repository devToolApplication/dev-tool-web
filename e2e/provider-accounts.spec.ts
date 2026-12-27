import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = '**/ai-agent-sdk-service/v1/admin/provider-accounts**';
const envelope = (data: unknown) => ({ traceId: 'provider-accounts-test', path: '/', status: 200, data });

const account = (id: string, label: string, status: string, authType = 'LOGIN', cooldownUntil: string | null = null) => ({
  id, provider: 'CODEX', authType, label, status, maxConcurrent: 3, running: 0,
  credentialId: null,
  cooldownUntil, plan: 'Plus',
  windows: [{ usedPercent: 35, windowMinutes: 300, resetsAt: '2026-12-26T13:00:00.000Z' },
    { usedPercent: 61, windowMinutes: 10080, resetsAt: '2027-01-02T00:00:00.000Z' }],
  quotaReadAt: '2026-12-26T12:00:00.000Z', lastUsedAt: '2026-12-26T11:00:00.000Z',
  createdAt: '2026-12-25T12:00:00.000Z', updatedAt: '2026-12-26T12:00:00.000Z',
});

async function mockApi(page: Page, loginCompleted = false): Promise<void> {
  let loginChecks = 0;
  let completed = false;
  await page.route(API, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/logins') && request.method() === 'POST') {
      await route.fulfill({ json: envelope({ loginId: 'login-1', status: 'PENDING', method: 'DEVICE', authUrl: null, accountEmail: null, verificationUrl: 'https://auth.example/activate', userCode: 'ABCD-EFGH', expiresAt: '2026-12-26T12:05:00.000Z', accountId: null, errorMessage: null }) });
      return;
    }
    if (path.endsWith('/logins/login-1')) {
      loginChecks += 1;
      completed = loginCompleted && loginChecks > 0;
      await route.fulfill({ json: envelope(loginCompleted && loginChecks > 0
        ? { loginId: 'login-1', status: 'COMPLETED', method: 'DEVICE', authUrl: null, accountEmail: 'user@example.com', verificationUrl: 'https://auth.example/activate', userCode: 'ABCD-EFGH', expiresAt: '2026-12-26T12:05:00.000Z', accountId: 'acct-new', errorMessage: null }
        : { loginId: 'login-1', status: 'PENDING', method: 'DEVICE', authUrl: null, accountEmail: null, verificationUrl: 'https://auth.example/activate', userCode: 'ABCD-EFGH', expiresAt: '2026-12-26T12:05:00.000Z', accountId: null, errorMessage: null }) });
      return;
    }
    if (request.method() === 'GET') {
      await route.fulfill({ json: envelope({ data: [
        account('acct-ready', 'Ready account', 'ACTIVE'), account('acct-cooling', 'Cooling account', 'ACTIVE', 'LOGIN', '2026-12-26T13:00:00.000Z'),
        account('acct-login', 'Needs login account', 'NEEDS_LOGIN'), account('acct-disabled', 'Disabled account', 'DISABLED'),
        ...(completed ? [account('acct-new', 'New Codex account', 'ACTIVE')] : []),
      ], metadata: { currentPage: 0, size: 100, totalElements: completed ? 5 : 4, totalPages: 1 } }) });
      return;
    }
    await route.fulfill({ json: envelope({ id: 'acct-new' }) });
  });
}

for (const viewport of [
  { name: '375', width: 375, height: 800 },
  { name: '1440', width: 1440, height: 900 },
]) {
  test(`provider accounts list and state filters at ${viewport.name}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockApi(page);
    await page.goto(`/ai-agent/provider-accounts?${BYPASS}`);
    await expect(page.getByText('Ready account')).toBeVisible();
    await expect(page.getByText('Cooling account')).toBeVisible();
    await expect(page.getByText('Needs login account')).toBeVisible();
    await expect(page.getByText('Disabled account')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/aiagent\./i); // không lộ khoá i18n
    // Bảng phải dùng ô đã trình bày, không in giá trị thô.
    await expect(page.locator('body')).not.toContainText(/NEEDS_LOGIN|DISABLED|2026-12-26T/);
    await expect(page.getByText('35%').first()).toBeVisible();
    await page.getByRole('button', { name: /Sẵn sàng/ }).click();
    await expect(page.getByText('Ready account')).toBeVisible();
    await expect(page.getByText('Needs login account')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`provider login completes at ${viewport.name}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockApi(page, true);
    await page.route('**/tool-mcrs/v1/admin/credentials**', async (route) => {
      await route.fulfill({ json: envelope({ data: [], metadata: { currentPage: 0, size: 100, totalElements: 0, totalPages: 0 } }) });
    });
    await page.goto(`/ai-agent/provider-accounts?${BYPASS}`);
    await page.getByRole('button', { name: 'Đăng nhập tài khoản' }).click();
    await page.getByLabel('Tên tài khoản').fill('New Codex account');
    await page.getByRole('button', { name: 'Mã thiết bị' }).click();
    await page.getByRole('button', { name: /Bắt đầu đăng nhập/ }).click();
    await expect(page.getByText('ABCD-EFGH')).toBeVisible();
    await expect(page.getByLabel('Mật khẩu')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Bỏ qua' }).click();
    await expect(page.locator('app-table').getByText('New Codex account')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`callback login saves the password to the vault at ${viewport.name}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    let linked = false;
    let createdBody: Record<string, unknown> | undefined;
    await page.route(API, async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === 'GET') {
        await route.fulfill({ json: envelope({ data: linked ? [account('acct-new', 'Saved account', 'ACTIVE')] : [], metadata: { currentPage: 0, size: 100, totalElements: linked ? 1 : 0, totalPages: 1 } }) });
      } else if (path.endsWith('/logins') && request.method() === 'POST') {
        await route.fulfill({ json: envelope({ loginId: 'callback-1', status: 'PENDING', method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', accountEmail: null, verificationUrl: null, userCode: null, expiresAt: '2026-12-26T12:15:00.000Z', accountId: null, errorMessage: null }) });
      } else if (path.endsWith('/callback') && request.method() === 'POST') {
        await route.fulfill({ json: envelope({ loginId: 'callback-1', status: 'COMPLETED', method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', accountEmail: 'user@example.com', verificationUrl: null, userCode: null, expiresAt: '2026-12-26T12:15:00.000Z', accountId: 'acct-new', errorMessage: null }) });
      } else {
        linked = true;
        await route.fulfill({ json: envelope({ id: 'acct-new', provider: 'CODEX', authType: 'LOGIN', label: 'New Codex account', status: 'ACTIVE', credentialId: 'credential-1', maxConcurrent: 3, running: 0, createdAt: '2026-12-26T12:00:00.000Z', updatedAt: '2026-12-26T12:00:00.000Z' }) });
      }
    });
    await page.route('**/tool-mcrs/v1/admin/credentials**', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ json: envelope({ data: [], metadata: { currentPage: 0, size: 100, totalElements: 0, totalPages: 0 } }) });
      } else {
        createdBody = route.request().postDataJSON() as Record<string, unknown>;
        await route.fulfill({ json: envelope({ id: 'credential-1', site: 'chatgpt.com', username: 'user@example.com' }) });
      }
    });
    await page.goto(`/ai-agent/provider-accounts?${BYPASS}`);
    await page.getByRole('button', { name: 'Đăng nhập tài khoản' }).click();
    await page.getByLabel('Tên tài khoản').fill('New Codex account');
    await page.getByRole('button', { name: /Bắt đầu đăng nhập/ }).click();
    await page.getByLabel('Link sau khi đăng nhập').fill('http://127.0.0.1:1455/auth/callback?code=login-code&state=login-state');
    await page.getByRole('button', { name: 'Hoàn tất' }).click();
    await expect(page.getByLabel('Mật khẩu')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByLabel('Mật khẩu').fill('vault-password');
    const saveButton = page.getByRole('button', { name: 'Lưu vào kho' });
    expect(await saveButton.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await saveButton.click();
    await expect.poll(() => createdBody).toMatchObject({ site: 'chatgpt.com', username: 'user@example.com' });
    await expect(page.getByText('Đã lưu vào kho và liên kết.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('Claude login by code can be saved to the vault', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.route(API, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/logins') && request.method() === 'POST') {
      expect(request.postDataJSON()).toMatchObject({ provider: 'CLAUDE', method: 'CODE' });
      await route.fulfill({ json: envelope({ loginId: 'claude-login', status: 'PENDING', method: 'CODE', authUrl: 'https://claude.ai/login', verificationUrl: null, userCode: null, accountEmail: null, expiresAt: '2026-12-27T13:05:00.000Z', accountId: null, errorMessage: null }) });
      return;
    }
    if (path.endsWith('/logins/claude-login/code') && request.method() === 'POST') {
      expect(request.postDataJSON()).toEqual({ loginSecretCode: 'claude-secret-code' });
      await route.fulfill({ json: envelope({ loginId: 'claude-login', status: 'COMPLETED', method: 'CODE', authUrl: 'https://claude.ai/login', verificationUrl: null, userCode: null, accountEmail: 'claude@example.com', expiresAt: '2026-12-27T13:05:00.000Z', accountId: 'claude-account', errorMessage: null }) });
      return;
    }
    if (path.endsWith('/provider-accounts/claude-account') && request.method() === 'PATCH') {
      await route.fulfill({ json: envelope({ ...account('claude-account', 'Claude work', 'ACTIVE'), provider: 'CLAUDE' }) });
      return;
    }
    if (request.method() === 'GET') {
      await route.fulfill({ json: envelope({ data: [], metadata: { currentPage: 0, size: 100, totalElements: 0, totalPages: 0 } }) });
      return;
    }
    await route.fulfill({ json: envelope({ id: 'claude-credential', site: 'claude.ai', username: 'claude@example.com' }) });
  });
  await page.route('**/tool-mcrs/v1/admin/credentials**', async (route) => {
    const request = route.request();
    if (request.method() === 'GET') await route.fulfill({ json: envelope({ data: [], metadata: { currentPage: 0, size: 100, totalElements: 0, totalPages: 0 } }) });
    else await route.fulfill({ json: envelope({ id: 'claude-credential', site: 'claude.ai', username: 'claude@example.com' }) });
  });
  await page.goto(`/ai-agent/provider-accounts?${BYPASS}`);
  await page.getByRole('button', { name: 'Đăng nhập tài khoản' }).click();
  await page.getByRole('button', { name: 'Claude' }).click();
  await page.getByLabel('Tên tài khoản').fill('Claude work');
  await expect(page.getByText('Cách đăng nhập')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bắt đầu đăng nhập' }).click();
  await expect(page.getByLabel('Mã đăng nhập Claude')).toBeVisible();
  await page.getByLabel('Mã đăng nhập Claude').fill('claude-secret-code');
  await page.getByRole('button', { name: 'Hoàn tất' }).click();
  await expect(page.getByLabel('Mật khẩu')).toBeVisible();
  await page.getByLabel('Mật khẩu').fill('vault-password');
  await page.getByRole('button', { name: 'Lưu vào kho' }).click();
  await expect(page.getByText('Đã lưu vào kho và liên kết.')).toBeVisible();
});

test('AGY login uses the code flow and appears in provider accounts', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  let completed = false;
  await page.route(API, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/logins') && request.method() === 'POST') {
      expect(request.postDataJSON()).toMatchObject({ provider: 'AGY', method: 'CODE' });
      await route.fulfill({ json: envelope({ loginId: 'agy-login', status: 'PENDING', method: 'CODE', authUrl: 'https://accounts.google.com/', accountEmail: null, verificationUrl: null, userCode: null, expiresAt: '2026-12-27T13:05:00.000Z', accountId: null, errorMessage: null }) });
      return;
    }
    if (path.endsWith('/logins/agy-login/code') && request.method() === 'POST') {
      expect(request.postDataJSON()).toEqual({ loginSecretCode: 'agy-login-code' });
      completed = true;
      await route.fulfill({ json: envelope({ loginId: 'agy-login', status: 'COMPLETED', method: 'CODE', authUrl: 'https://accounts.google.com/', accountEmail: null, verificationUrl: null, userCode: null, expiresAt: '2026-12-27T13:05:00.000Z', accountId: 'agy-account', errorMessage: null }) });
      return;
    }
    if (request.method() === 'GET') {
      await route.fulfill({ json: envelope({ data: completed ? [{ ...account('agy-account', 'AGY work', 'ACTIVE'), provider: 'AGY' }] : [], metadata: { currentPage: 0, size: 100, totalElements: completed ? 1 : 0, totalPages: 1 } }) });
      return;
    }
    await route.fulfill({ json: envelope({ id: 'agy-account' }) });
  });
  await page.goto(`/ai-agent/provider-accounts?${BYPASS}`);
  await page.getByRole('button', { name: 'Đăng nhập tài khoản' }).click();
  await page.getByRole('button', { name: 'Antigravity' }).click();
  await expect(page.getByText('Cách đăng nhập')).toHaveCount(0);
  await page.getByLabel('Tên tài khoản').fill('AGY work');
  await page.getByRole('button', { name: /Bắt đầu đăng nhập/ }).click();
  await page.getByLabel('Mã đăng nhập Antigravity').fill('agy-login-code');
  await page.getByRole('button', { name: 'Hoàn tất' }).click();
  await expect(page.getByText('AGY work')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

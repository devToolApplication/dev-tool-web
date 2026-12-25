import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = '**/tool-mcrs/v1/admin/machines';
const SHOTS = process.env['E2E_SHOT_DIR'];

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const rows = [
  {
    id: 101,
    label: 'novel-tts',
    gpuName: 'RTX 4090',
    gpuCount: 1,
    pricePerHour: 0.42,
    status: 'RUNNING',
    rawStatus: 'running',
    startedAt: null,
  },
  {
    id: 102,
    label: null,
    gpuName: 'RTX 3090',
    gpuCount: 2,
    pricePerHour: 0.31,
    status: 'STOPPED',
    rawStatus: 'exited',
    startedAt: null,
  },
];

const rentals = [{ id: 'r1', llmType: 'vieneu-v3', status: 'READY', instanceId: 101, reason: null, createdAt: '2026-12-24T00:00:00Z', readyAt: null }];

async function mockApi(page: Page, sent: string[]): Promise<void> {
  await page.route('**/tool-mcrs/v1/admin/rentals', (route) => route.fulfill({ json: envelope(rentals) }));
  await page.route(`${API}**`, (route) => {
    const method = route.request().method();
    if (method !== 'GET')
      sent.push(
        `${method} ${new URL(route.request().url()).pathname.replace(/^.*\/machines/, '')}`,
      );
    return route.fulfill({ json: envelope(method === 'GET' ? rows : { id: 101 }) });
  });
}

for (const vp of [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 800 },
]) {
  test(`tool-mcrs máy thuê · ${vp.name}`, async ({ page }) => {
    const sent: string[] = [];
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await mockApi(page, sent);
    await page.goto(`/tool-mcrs/machines?${BYPASS}`);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('novel-tts (#101)').first()).toBeVisible();
    await expect(page.getByTestId('tm-machine-total')).toContainText('$0.420');
    await expect(page.getByText('vieneu-v3').first()).toBeVisible();
    await expect(page.getByTestId('tm-machine-stop-101')).toBeVisible();
    await expect(page.getByTestId('tm-machine-stop-102')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (SHOTS)
      await page.screenshot({ path: `${SHOTS}/machines-${vp.name}-list.png`, fullPage: true });

    await page.getByTestId('tm-machine-destroy-101').getByRole('button').click();
    const dialog = page.locator('app-confirm-dialog-host');
    await expect(dialog).toContainText('novel-tts (#101)');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/machines-${vp.name}-confirm.png` });
    expect(sent).toEqual([]);
    await dialog.getByRole('button', { name: 'Huỷ máy' }).click();
    await expect.poll(() => sent).toEqual(['DELETE /101']);
  });
}

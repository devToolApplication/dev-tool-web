import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = '**/tool-mcrs/v1/admin/tts-profiles';
const SHOTS = process.env['E2E_SHOT_DIR'];

const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
const profile = {
  llmType: 'vieneu-v3', name: 'VieNeu v3', image: 'pytorch/pytorch:2.4.0', installScript: 'pip install vieneu',
  env: {}, diskGb: 30, gpuNames: ['RTX 3060'], maxPricePerHour: 0.2, port: 8443, installMinutes: 15,
  idleMinutes: 2, maxLifetimeMinutes: 240, voices: ['Binh', 'Lan'], batchSize: 8, gpuBatch: 32, enabled: true,
};

async function mockApi(page: Page, sent: { call: string; body: unknown }[]): Promise<void> {
  await page.route(`${API}**`, (route) => {
    const method = route.request().method();
    if (method !== 'GET') {
      const path = new URL(route.request().url()).pathname.replace(/^.*\/tts-profiles/, '');
      sent.push({ call: `${method} ${path}`, body: route.request().postDataJSON() });
    }
    return route.fulfill({ json: envelope(method === 'GET' ? [profile] : profile) });
  });
}

for (const vp of [{ name: '1440', width: 1440, height: 900 }, { name: '375', width: 375, height: 800 }]) {
  test(`tool-mcrs cấu hình máy đọc · ${vp.name}`, async ({ page }) => {
    const sent: { call: string; body: unknown }[] = [];
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await mockApi(page, sent);
    await page.goto(`/tool-mcrs/tts-profiles?${BYPASS}`);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('VieNeu v3').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tts-${vp.name}-list.png`, fullPage: true });

    await page.getByTestId('tm-tts-edit-vieneu-v3').getByRole('button').click();
    await expect(page.getByTestId('tm-tts-save')).toBeVisible();
    await expect(page.locator('app-input-multi .app-chip-label')).toHaveText(['Binh', 'Lan', 'RTX 3060']);
    await page.waitForTimeout(300); // nhãn nổi của ô có placeholder chạy hiệu ứng 150 ms
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tts-${vp.name}-form.png` });
    await page.getByTestId('tm-tts-save').getByRole('button').click();
    await expect.poll(() => sent.map((s) => s.call)).toEqual(['PUT /vieneu-v3']);
    expect(sent[0]?.body).toEqual(profile);

    await page.getByTestId('tm-tts-delete-vieneu-v3').getByRole('button').click();
    const dialog = page.locator('app-confirm-dialog-host');
    await expect(dialog).toContainText('VieNeu v3');
    await dialog.getByRole('button', { name: 'Xoá' }).click();
    await expect.poll(() => sent.map((s) => s.call)).toEqual(['PUT /vieneu-v3', 'DELETE /vieneu-v3']);
  });
}

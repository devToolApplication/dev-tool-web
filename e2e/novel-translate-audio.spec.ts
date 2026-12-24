import { expect, test, type Page } from '@playwright/test';

const BYPASS = 'dangerously-skip-permissions';
const API = 'http://localhost:31040/novel-translate-service/v1';
const SHOTS = process.env['E2E_SHOT_DIR'];
const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });

const chapter = (position: number) => ({
  chapterId: `00000${position}`, title: `Chương ${position}`, position, segmentCount: 1, state: 'QA_PASSED',
  issueCount: 0, hasTranslation: true,
});
const audio = [
  { chapterId: '000001', status: 'DONE', fileId: 'f1', stale: true },
  { chapterId: '000002', status: 'QUEUED', stale: false },
];

async function mockApi(page: Page, sent: { call: string; body: unknown }[]): Promise<void> {
  await page.route(`${API}/**`, (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/novel-translate-service/v1', '');
    if (request.method() !== 'GET') sent.push({ call: `${request.method()} ${path}`, body: request.postDataJSON() });
    const data = (() => {
      if (path === '/novels/n1') return { id: 'n1', title: 'Truyện A', sourceLanguage: 'zh-CN', targetLanguage: 'vi', genreIds: [] };
      if (path === '/novels/n1/chapter-status') return { data: [chapter(1), chapter(2), chapter(3)], metadata: { currentPage: 0, size: 20, totalElements: 3, totalPages: 1 } };
      if (path === '/novels/n1/audio' && request.method() === 'GET') return { items: audio };
      if (path === '/novels/n1/audio') return { queued: ['000001', '000003'], skipped: [] };
      if (path === '/novels/n1/audio/cancel') return { cancelled: ['000002'], running: [] };
      if (path === '/tts-profiles') return [{ llmType: 'vieneu-v3', name: 'VieNeu v3', voices: ['Binh', 'Lan'], enabled: true }];
      if (path === '/novels/n1/audio-settings') return { settings: { llmType: 'vieneu-v3', mode: 'DIALOGUE', narratorVoice: 'Binh', dialogueVoice: 'Lan' } };
      if (path === '/novels/n1/glossary') return [{ id: 'nang', original: '她', translated: 'Nàng', aliases: [], type: 'person', status: 'APPROVED' }];
      return [];
    })();
    return route.fulfill({ json: envelope(data) });
  });
  await page.route('**/file-mcrs/v1/download/f1', (route) => route.fulfill({ contentType: 'audio/mpeg', body: Buffer.from('ID3') }));
}

for (const vp of [{ name: '1440', width: 1440, height: 900 }, { name: '375', width: 375, height: 800 }]) {
  test(`novel-translate audio · ${vp.name}`, async ({ page }) => {
    const sent: { call: string; body: unknown }[] = [];
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await mockApi(page, sent);
    await page.goto(`/novel-translate/novels/n1?${BYPASS}`);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Audio cũ')).toBeVisible();
    await expect(page.getByText('Chờ đọc')).toBeVisible();
    await page.getByRole('button', { name: 'Nghe' }).click();
    await expect(page.locator('app-audio-player audio')).toHaveAttribute('src', /^blob:/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/audio-${vp.name}-list.png`, fullPage: true });

    for (const position of [1, 2, 3]) {
      await page.getByRole('checkbox', { name: new RegExp(`${position}$`) }).check();
    }
    await expect(page.getByTestId('nt-audio-convert')).toContainText('2');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/audio-${vp.name}-selected.png` });
    await page.getByTestId('nt-audio-cancel').getByRole('button').click();
    await page.locator('app-confirm-dialog-host').getByRole('button', { name: /Huỷ audio/ }).click();
    await expect.poll(() => sent.map((s) => s.call)).toEqual(['POST /novels/n1/audio/cancel']);
    expect(sent[0]?.body).toEqual({ chapterIds: ['000002'] });

    for (const position of [1, 3]) {
      await page.getByRole('checkbox', { name: new RegExp(`${position}$`) }).check();
    }
    await page.getByTestId('nt-audio-convert').getByRole('button').click();
    await expect.poll(() => sent.length).toBe(2);
    expect(sent[1]?.body).toEqual({ chapterIds: ['000001', '000003'] });

    await page.getByRole('tab', { name: 'Giọng đọc' }).click();
    await expect(page.getByText('VieNeu v3')).toBeVisible();
    await expect(page.getByText('Lan', { exact: true })).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/audio-${vp.name}-settings.png`, fullPage: true });
    await page.getByTestId('nt-audio-save').getByRole('button').click();
    await expect.poll(() => sent.length).toBe(3);
    expect(sent[2]).toEqual({
      call: 'PUT /novels/n1/audio-settings',
      body: { llmType: 'vieneu-v3', mode: 'DIALOGUE', narratorVoice: 'Binh', dialogueVoice: 'Lan', characterVoices: {} },
    });

    await page.getByText('Giọng dẫn và giọng thoại').click();
    await page.getByText('Theo nhân vật').click();
    await expect(page.getByText('Giọng của từng nhân vật')).toBeVisible();
    await page.getByText('Như giọng thoại').click();
    await page.getByRole('button', { name: 'Binh', exact: true }).click();
    await page.getByTestId('nt-audio-save').getByRole('button').click();
    await expect.poll(() => sent.length).toBe(4);
    expect(sent[3]?.body).toMatchObject({ mode: 'CHARACTER', characterVoices: { nang: 'Binh' } });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/audio-${vp.name}-characters.png`, fullPage: true });
  });
}

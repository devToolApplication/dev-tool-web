import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const API = 'http://localhost:31040/novel-translate-service/v1';
const APP_BASE_URL =
  process.env['APP_BASE_URL'] || `http://127.0.0.1:${process.env['APP_PORT'] || '4200'}`;
const NOVEL_ID = 'minimal-ui-fixture';
const envelope = (data: unknown) => ({ traceId: 'minimal-ui-e2e', path: '/', status: 200, data });
const longText =
  'Bản dịch cần giữ giọng kể nhất quán, diễn đạt tự nhiên và bảo toàn sắc thái nhân vật trong từng chương. '.repeat(
    4,
  );
const longName = `e2e-minimal-ui-novel-translate-${'x'.repeat(45)}`;
const novelTitle = `e2e-minimal-ui · Biên niên sử về hành trình dịch truyện dài ${longText.slice(0, 100)}`;
const novelFixture = {
  id: NOVEL_ID,
  title: novelTitle,
  source: { info: { author: `Tác giả có bút danh dài · ${longText.slice(0, 90)}` } },
  sourceLanguage: 'zh-CN',
  targetLanguage: 'vi',
  genreIds: ['genre-long'],
  chapterCount: 1,
  statusCounts: { NOT_TRANSLATED: 1 },
};

const tabs = [
  { label: 'Chương', value: 'chapters', slug: 'chapters' },
  { label: 'Đề xuất', value: 'proposals', slug: 'proposals' },
  { label: 'Thuật ngữ', value: 'terms', slug: 'terms' },
  { label: 'Văn phong', value: 'style', slug: 'style' },
  { label: 'Đăng truyện', value: 'publish', slug: 'publish' },
] as const;

function mockResponse(path: string, method: string): { matched: boolean; data: unknown } {
  if (method !== 'GET') return { matched: true, data: {} };

  if (path === '/novels') return { matched: true, data: [novelFixture] };
  if (path === `/novels/${NOVEL_ID}`) return { matched: true, data: novelFixture };

  if (path === `/novels/${NOVEL_ID}/chapter-status`) {
    return {
      matched: true,
      data: {
        data: [
          {
            chapterId: 'chapter-long',
            title: `Chương mở đầu · ${longText.slice(0, 100)}`,
            position: 1,
            segmentCount: 12,
            state: 'NOT_TRANSLATED',
            issueCount: 0,
            hasTranslation: false,
          },
        ],
        metadata: { currentPage: 0, size: 20, totalElements: 1, totalPages: 1 },
        counts: { NOT_TRANSLATED: 1 },
      },
    };
  }

  if (path === `/novels/${NOVEL_ID}/batches`) return { matched: true, data: [] };
  if (path === `/novels/${NOVEL_ID}/audio`) return { matched: true, data: { items: [] } };
  if (path === `/novels/${NOVEL_ID}/proposals`) {
    return {
      matched: true,
      data: [
        {
          id: 'proposal-long',
          type: 'STYLE',
          action: 'ADD',
          value: { name: longName, content: longText },
          reason: `Đề xuất có lý do dài để kiểm tra bố cục điện thoại: ${longText}`,
          chapters: [1, 2, 3],
          status: 'PENDING',
        },
      ],
    };
  }
  if (path === `/novels/${NOVEL_ID}/glossary`) {
    return {
      matched: true,
      data: [
        {
          id: 'term-long',
          original: `原文 · ${longText.slice(0, 100)}`,
          translated: `Bản dịch thuật ngữ · ${longText.slice(0, 100)}`,
          aliases: [longName, `Bí danh dài · ${longText.slice(0, 60)}`],
          type: 'person',
          status: 'PROPOSED',
        },
      ],
    };
  }
  if (path === `/novels/${NOVEL_ID}/style-guide`) {
    return {
      matched: true,
      data: {
        guide: `Hướng dẫn giọng văn hiện tại · ${longText}`,
        items: [
          {
            id: 'style-long',
            name: longName,
            changes: [{ id: 'style-change-long', fromChapter: 1, content: longText, by: 'PERSON' }],
          },
        ],
      },
    };
  }
  if (path === `/novels/${NOVEL_ID}/style-guide/suggestion`) {
    return {
      matched: true,
      data: {
        translatedChapters: 12,
        status: 'READY',
        guide: `Gợi ý văn phong dài · ${longText}`,
        items: [{ name: longName, content: longText }],
        samples: [],
      },
    };
  }
  if (path === `/novels/${NOVEL_ID}/rules`) {
    return {
      matched: true,
      data: [{ id: 'rule-long', text: `Quy tắc bắt buộc · ${longText}`, sourceQuote: longText }],
    };
  }
  if (path === `/novels/${NOVEL_ID}/address-rules`) {
    return {
      matched: true,
      data: [
        {
          id: 'address-long',
          speaker: 'speaker-long',
          listener: 'listener-long',
          speakerName: `Nhân vật nói · ${longText.slice(0, 60)}`,
          listenerName: `Nhân vật nghe · ${longText.slice(0, 60)}`,
          selfTerm: `Xưng hô dài · ${longText.slice(0, 70)}`,
          addressTerm: `Cách gọi dài · ${longText.slice(0, 70)}`,
          fromChapter: 1,
          by: 'PERSON',
        },
      ],
    };
  }
  if (path === `/novels/${NOVEL_ID}/relations`) {
    return {
      matched: true,
      data: [
        {
          id: 'relation-long',
          characterA: 'character-a',
          characterB: 'character-b',
          characterAName: `Nhân vật A · ${longText.slice(0, 50)}`,
          characterBName: `Nhân vật B · ${longText.slice(0, 50)}`,
          type: 'đồng minh',
          note: `Ghi chú quan hệ dài · ${longText}`,
          fromChapter: 2,
          by: 'PERSON',
        },
      ],
    };
  }
  if (path === '/genres') {
    return {
      matched: true,
      data: [{ id: 'genre-long', name: `Thể loại phiêu lưu · ${longText.slice(0, 80)}` }],
    };
  }
  if (path === `/novels/${NOVEL_ID}/publication`) {
    return {
      matched: true,
      data: { rightsStatus: 'CLEARED', published: null, readerAvailable: true },
    };
  }
  if (path === `/novels/${NOVEL_ID}/audio-settings`) {
    return {
      matched: true,
      data: {
        settings: {
          llmType: 'voice-long',
          mode: 'SINGLE',
          narratorVoice: `Giọng đọc dài · ${longText.slice(0, 70)}`,
          dialogueVoice: null,
          characterVoices: {},
        },
      },
    };
  }
  if (path === '/tts-profiles') {
    return {
      matched: true,
      data: [
        {
          llmType: 'voice-long',
          name: `Cấu hình máy đọc truyện · ${longText.slice(0, 80)}`,
          voices: [`Giọng dẫn dài · ${longText.slice(0, 70)}`],
          enabled: true,
        },
      ],
    };
  }

  return { matched: false, data: [] };
}

async function mockAllNetwork(page: Page, unmockedApiCalls: string[]): Promise<void> {
  const appOrigin = new URL(APP_BASE_URL).origin;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (
      url.origin === new URL(API).origin &&
      url.pathname.startsWith('/novel-translate-service/v1')
    ) {
      const path = url.pathname.replace('/novel-translate-service/v1', '');
      const response = mockResponse(path, route.request().method());
      if (!response.matched) unmockedApiCalls.push(`${route.request().method()} ${path}`);
      await route.fulfill({ json: envelope(response.data) });
      return;
    }
    if (url.origin === appOrigin) {
      await route.continue();
      return;
    }
    await route.abort();
  });
  page.routeWebSocket('**/*', (socket) => socket.close());
}

async function assertPrimaryAction(
  page: Page,
  value: (typeof tabs)[number]['value'],
): Promise<void> {
  if (value === 'proposals') {
    await page
      .locator('nt-proposals-tab app-table [role="rowgroup"] input[type="checkbox"]')
      .first()
      .check();
    const action = page.getByRole('button', { name: 'Áp dụng 1 mục', exact: true });
    await expect(action).toBeVisible();
    await expect(action).toBeEnabled();
    return;
  }

  const actionNames = {
    chapters: 'Dịch',
    terms: 'Thêm thuật ngữ',
    style: 'Thêm mục',
    publish: 'Lưu thông tin',
  } as const;
  const action = page.getByRole('button', { name: actionNames[value], exact: true });
  await expect(action).toBeVisible();
  await expect(action).toBeEnabled();
}

test('minimal novel translate layout at mobile and desktop widths', async ({ page }) => {
  const unmockedApiCalls: string[] = [];
  await mockAllNetwork(page, unmockedApiCalls);

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(`/novel-translate/novels/${NOVEL_ID}?dangerously-skip-permissions`);
    await expect(page.getByRole('tablist')).toBeVisible();

    const renderedTabs = await page.getByRole('tab').evaluateAll((elements) =>
      elements.map((element) => {
        const label = element.cloneNode(true) as HTMLElement;
        label.querySelector('.app-tab__count')?.remove();
        return label.textContent?.trim();
      }),
    );
    expect(renderedTabs).toEqual(tabs.map((tab) => tab.label));

    const screenshotDirectory = join(
      process.cwd(),
      'test-results',
      'novel-translate-minimal-ui',
      test.info().project.name,
      String(test.info().repeatEachIndex),
    );
    await mkdir(screenshotDirectory, { recursive: true });

    for (const tab of tabs) {
      const tabButton = page.getByRole('tab', { name: new RegExp(`^${tab.label}(?:\\s*\\d+)?$`) });
      await tabButton.click();
      await assertPrimaryAction(page, tab.value);

      const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(
        documentWidth,
        `${tab.label} at ${viewport.width}px must not overflow the document horizontally`,
      ).toBeLessThanOrEqual(viewport.width);

      await page.screenshot({
        path: join(screenshotDirectory, `${viewport.width}-${tab.slug}.png`),
      });
    }
  }

  expect(unmockedApiCalls).toEqual([]);
});

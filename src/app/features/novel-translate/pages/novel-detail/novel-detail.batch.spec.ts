import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import type { SocketStatus } from '@core/integrations/notification-socket/notification-socket';
import type { ToolEventMessage } from '@core/notifications/tool-event.model';
import { BatchApiService } from '../../api/batch-api.service';
import { ChapterStatusApiService } from '../../api/chapter-status-api.service';
import { GenreApiService } from '../../api/genre-api.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { ProposalApiService } from '../../api/proposal-api.service';
import { TranslationPipelineApiService } from '../../api/translation-pipeline-api.service';
import type { BatchRow } from '../../models/batch.model';
import type { ChapterStatusRow } from '../../models/novel.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { NovelDetailPage } from './novel-detail.page';

const chapter = (position: number, extra: Partial<ChapterStatusRow> = {}): ChapterStatusRow => ({
  chapterId: String(position).padStart(6, '0'),
  title: `C${position}`,
  position,
  segmentCount: 1,
  state: 'NOT_TRANSLATED',
  issueCount: 0,
  hasTranslation: false,
  ...extra,
});

const running: BatchRow = {
  batchId: 'b1',
  kind: 'TRANSLATE',
  total: 4,
  counts: { WAITING: 1, RUNNING: 1, DONE: 1, NEEDS_LOOK: 1, CANCELLED: 0 },
  running: { chapterId: '000020', position: 20, step: 'QA' },
  needsLook: [{ chapterId: '000019', position: 19, reason: 'QA_FAIL' }],
};
const finished: BatchRow = { ...running, counts: { WAITING: 0, RUNNING: 0, DONE: 3, NEEDS_LOOK: 1, CANCELLED: 0 }, running: undefined };

const all = [
  chapter(1, { state: 'APPROVED', hasTranslation: true }),
  chapter(2, { state: 'TRANSLATING' }),
  chapter(3),
  chapter(4, { queued: true }),
  ...Array.from({ length: 236 }, (_, i) => chapter(i + 5)),
];

function setup(
  options: { canExecute?: boolean; batches?: BatchRow[]; chapters?: ChapterStatusRow[] } = {},
) {
  const batches = { current: options.batches ?? [] };
  const chapters = options.chapters ?? all;
  const list = vi.fn((_novel: string, page: number, size: number) =>
    of({
      items: chapters.slice(page * size, (page + 1) * size),
      page,
      size,
      totalElements: chapters.length,
      totalPages: options.chapters ? Math.ceil(chapters.length / size) : 12,
      counts: null,
    }),
  );
  const api = {
    list: vi.fn(() => of(batches.current)),
    translate: vi.fn((_novel: string, ids: readonly string[], _retranslate: boolean) => of({ queued: ids.length, skipped: 0 })),
    review: vi.fn((_novel: string, ids: readonly string[]) => of({ queued: ids.length, skipped: 0 })),
    cancel: vi.fn(() => of(undefined)),
  };
  const translate = vi.fn(() => of({ pipelineId: undefined }));
  const getStatus = vi.fn();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ novelId: 'n1' }) } } },
      { provide: ChapterStatusApiService, useValue: { list } },
      { provide: BatchApiService, useValue: api },
      { provide: ProposalApiService, useValue: { list: () => of([]), decide: vi.fn() } },
      { provide: TranslationPipelineApiService, useValue: { translate, getStatus } },
      { provide: NovelsApiService, useValue: { get: () => new Subject() } },
      { provide: GenreApiService, useValue: { list: () => of([]) } },
      { provide: PermissionService, useValue: { has: (p: string) => p !== 'NOVEL_TRANSLATE_EXECUTE' || (options.canExecute ?? true) } },
      {
        provide: NOTIFICATION_SOCKET,
        useValue: { status: signal<SocketStatus>('connected'), events$: new Subject<ToolEventMessage>(), reconnected$: new Subject<void>() },
      },
    ],
  });
  const fixture = TestBed.createComponent(NovelDetailPage);
  const view = dom(fixture);
  view.settle();
  const boxes = () => Array.from(document.body.querySelectorAll<HTMLInputElement>('.nt-chapter__pick input'));
  const tick = (position: number) => {
    boxes()[position]!.click();
    view.settle();
  };
  const field = (label: string, value: string) => view.type(label, value);
  return { fixture, view, api, list, translate, getStatus, boxes, tick, field, batches };
}

describe('NovelDetailPage: batch translation', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('keeps the selection across pages and sends only what may be translated', async () => {
    const { fixture, view, api, boxes, tick } = setup();
    // Ô chọn dùng chung nhận trạng thái disabled trễ một nhịp.
    await new Promise((resolve) => setTimeout(resolve));
    view.settle();
    // boxes[0] là ô đầu bảng; chương 2 (đang dịch) và 4 (đang chờ) không chọn được.
    expect([boxes()[2]!.disabled, boxes()[4]!.disabled]).toEqual([true, true]);
    tick(1);
    tick(3);
    const page = fixture.componentInstance as unknown as { onPage(p: object): void };
    page.onPage({ page: 1, size: 20, totalElements: all.length });
    view.settle();
    tick(1);
    expect(view.text()).toContain('Đã chọn 3 chương');
    expect(view.text()).toContain('1 đã dịch · 2 chưa dịch');
    view.click('Dịch 2 chương');
    expect(api.translate).toHaveBeenCalledWith('n1', ['000003', '000021'], false);
    expect(view.text()).toContain('Đã đưa vào hàng đợi 2 chương.');
    expect(view.text()).not.toContain('Đã chọn 3 chương');
  });

  it('selects a chapter range across pages', () => {
    const { view, list, field } = setup();
    field('Từ chương', '199');
    field('đến', '202');
    view.click('Chọn');
    expect(list).toHaveBeenCalledWith('n1', 0, 200, null);
    expect(list).toHaveBeenCalledWith('n1', 1, 200, null);
    expect(view.text()).toContain('Đã chọn 4 chương');
  });

  it('selects all untranslated chapters from every page', () => {
    const { view, list } = setup();
    view.click('Chọn tất cả chương chưa dịch');
    // Chương đã xếp hàng không được lấy lại.
    expect(list).toHaveBeenCalledWith('n1', 0, 200, 'NOT_TRANSLATED', true);
    expect(list).toHaveBeenCalledWith('n1', 11, 200, 'NOT_TRANSLATED', true);
    expect(view.text()).toContain('Đã chọn');
  });

  it('keeps the selection bar usable with 1,200 selected chapters', () => {
    const chapters = Array.from({ length: 1_200 }, (_, index) => chapter(index + 1));
    const { fixture, view, list, api, field } = setup({ chapters });
    field('Từ chương', '1');
    field('đến', '1200');
    view.click('Chọn');

    expect(view.text()).toContain('Đã chọn 1200 chương');
    expect(view.buttons('Dịch 1200 chương')[0]!.disabled).toBe(false);
    fixture.componentInstance['onTranslate'](
      chapter(1_201, { state: 'APPROVED', hasTranslation: true }),
    );
    fixture.detectChanges();
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
    expect(view.text()).toContain('Đã chọn 1200 chương');
    view.click('Dịch 1200 chương');
    expect(api.translate).toHaveBeenCalledWith(
      'n1',
      expect.arrayContaining(chapters.map((row) => row.chapterId)),
      false,
    );
    expect(api.translate.mock.calls[0]?.[1]).toHaveLength(1_200);
    expect(list).toHaveBeenCalledWith('n1', 5, 200, null);
  });

  it('shows progress, stops polling when done and jumps to a chapter that needs a look', () => {
    vi.useFakeTimers();
    const { view, api, batches, list } = setup({ batches: [running] });
    expect(view.text()).toContain('Đang dịch loạt 4 chương');
    expect(view.text()).toContain('Chương 20 đang chấm QA');
    expect(view.text()).toContain('QA chưa đạt sau các vòng sửa');
    batches.current = [finished];
    vi.advanceTimersByTime(5000);
    view.settle();
    expect(view.text()).toContain('Đã dịch xong loạt 4 chương');
    const calls = api.list.mock.calls.length;
    vi.advanceTimersByTime(20000);
    expect(api.list.mock.calls.length).toBe(calls);
    list.mockClear();
    view.click('Xem');
    expect(list).toHaveBeenCalledWith('n1', 0, 20, null);
  });

  it('stops a batch', () => {
    vi.useFakeTimers();
    const { view, api } = setup({ batches: [running] });
    view.click('Dừng');
    expect(api.cancel).toHaveBeenCalledWith('n1', 'b1');
  });

  it('says a queued translation is waiting and watches nothing', () => {
    const { view, getStatus } = setup();
    view.click('Dịch', view.buttons('Dịch').findIndex((b) => !b.disabled && b.textContent!.trim() === 'Dịch'));
    expect(view.text()).toContain('Đã xếp hàng');
    expect(getStatus).not.toHaveBeenCalled();
  });

  it('shows no batch controls without execute', () => {
    const { view, boxes } = setup({ canExecute: false, batches: [running] });
    expect(boxes()).toHaveLength(0);
    expect(view.buttons('Dừng')).toHaveLength(0);
    expect(view.text()).not.toContain('Từ chương');
  });

  it('reviews the translated chapters of the selection in one batch', () => {
    const { view, api, tick } = setup();
    tick(1);
    tick(3);
    expect(view.buttons('Soát ngữ cảnh 1 chương')).toHaveLength(1);
    view.click('Soát ngữ cảnh 1 chương');
    expect(api.review).toHaveBeenCalledWith('n1', ['000001']);
    expect(view.text()).not.toContain('Đã chọn');
  });

  it('blocks a review above 50 chapters and says why', () => {
    const translated = all.map((row) => ({ ...row, hasTranslation: true }));
    const { view, list, field } = setup();
    list.mockImplementation((_n: string, page: number, size: number) =>
      of({ items: translated.slice(page * size, (page + 1) * size), page, size, totalElements: translated.length, totalPages: 2, counts: null }),
    );
    field('Từ chương', '5');
    field('đến', '60');
    view.click('Chọn');
    expect(view.buttons('Soát ngữ cảnh 56 chương')[0]!.disabled).toBe(true);
    expect(view.text()).toContain('AI soát tối đa 50 chương một lần');
  });

  const review = (counts: Partial<BatchRow['counts']>, pending = 0): BatchRow => ({
    batchId: 'r1',
    kind: 'REVIEW',
    total: 3,
    counts: { WAITING: 0, RUNNING: 0, DONE: 0, NEEDS_LOOK: 0, CANCELLED: 0, ...counts },
    needsLook: counts.NEEDS_LOOK ? [{ chapterId: '', position: 1, reason: 'TECHNICAL' }] : [],
    review: { chapterIds: ['000001', '000002', '000003'], positions: [1, 2, 3], part: 2, parts: 5, pending },
  });

  it('shows the part being read, and after a failure reviews the same chapters again', () => {
    vi.useFakeTimers();
    const { view, api, batches } = setup({ batches: [review({ RUNNING: 1 })] });
    expect(view.text()).toContain('Đang soát ngữ cảnh chương 1–3');
    expect(view.text()).toContain('đang đọc phần 2/5');
    batches.current = [review({ NEEDS_LOOK: 1 })];
    vi.advanceTimersByTime(5000);
    view.settle();
    expect(view.text()).toContain('Phần 2/5 lỗi 2 lần');
    view.click('Soát lại');
    expect(api.review).toHaveBeenCalledWith('n1', ['000001', '000002', '000003']);
  });

  it('offers the proposals when a review is done', () => {
    vi.useFakeTimers();
    const { view, batches } = setup({ batches: [review({ RUNNING: 1 })] });
    batches.current = [review({ DONE: 1 }, 4)];
    vi.advanceTimersByTime(5000);
    view.settle();
    view.click('Xem 4 đề xuất');
    expect(document.body.querySelector('nt-proposals-tab')).not.toBeNull();
  });

  it('still shows a batch that finished with chapters to look at, until hidden', () => {
    const { view } = setup({ batches: [finished] });
    expect(view.text()).toContain('Đã dịch xong loạt 4 chương');
    expect(view.text()).toContain('QA chưa đạt sau các vòng sửa');
    view.click('Ẩn');
    expect(view.text()).not.toContain('Đã dịch xong loạt');
    expect(setup({ batches: [finished] }).view.text()).not.toContain('Đã dịch xong loạt');
  });

  it('does not bring back a clean finished batch, or one a newer batch replaced', () => {
    const clean: BatchRow = { ...finished, counts: { WAITING: 0, RUNNING: 0, DONE: 4, NEEDS_LOOK: 0, CANCELLED: 0 }, needsLook: [] };
    expect(setup({ batches: [clean] }).view.text()).not.toContain('loạt 4 chương');
    const newer = { ...clean, batchId: 'b2' };
    expect(setup({ batches: [newer, finished] }).view.text()).not.toContain('loạt 4 chương');
  });

  it('says so when there is nothing left to pick', () => {
    const { view, list } = setup();
    list.mockImplementation(() => of({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0, counts: null }));
    view.click('Chọn tất cả chương chưa dịch');
    expect(view.text()).toContain('Không còn chương chưa dịch nào để chọn');
  });
});

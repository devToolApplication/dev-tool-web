import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { GenreApiService } from '../../api/genre-api.service';
import { GlossaryApiService } from '../../api/glossary-api.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { PublicationApiService } from '../../api/publication-api.service';
import { toNovelRow } from '../../models/novel.mapper';
import { Button } from '@shared/ui/primitives/button/button';
import { ChapterStatusApiService } from '../../api/chapter-status-api.service';
import { TranslationPipelineApiService } from '../../api/translation-pipeline-api.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { ChapterStatusRow } from '../../models/novel.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { signal } from '@angular/core';
import { Subject } from 'rxjs';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import type { SocketStatus } from '@core/integrations/notification-socket/notification-socket';
import type { ToolEventMessage } from '@core/notifications/tool-event.model';
import { TranslationPipelineStore } from '../../stores/translation-pipeline.store';
import { RELOAD_RETRY_DELAY_MS as REFRESH_INTERVAL_MS } from '@core/notifications/retry-reload';
import { NovelDetailPage } from './novel-detail.page';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import { ToastService } from '@core/notifications/toast.service';

const row: ChapterStatusRow = {
  chapterId: '000001',
  title: 'C1',
  position: 1,
  segmentCount: 1,
  state: 'NEEDS_REVIEW',
  reason: 'QA_FAIL',
  issueCount: 2,
  hasTranslation: true,
};
const page = (items: ChapterStatusRow[]) =>
  of({ items, page: 0, size: 50, totalElements: items.length, totalPages: 1, counts: null });

function setup(
  options: {
    canRead?: boolean;
    canExecute?: boolean;
    queryTab?: string;
    list?: (...args: unknown[]) => Observable<unknown>;
    runHistory?: () => Observable<unknown>;
  } = {},
) {
  const list = vi.fn(options.list ?? (() => page([row])));
  const translate = vi.fn((_novelId: string, _chapterId: string, _confirm?: boolean) =>
    of({ pipelineId: 'p1' }),
  );
  const retryWaiting = vi.fn((_novelId: string, _chapterId: string) => of(undefined));
  const stopWaiting = vi.fn((_novelId: string, _chapterId: string) => of(undefined));
  const cancelRun = vi.fn((_novelId: string, _runId: string) => of(undefined));
  const stopNovel = vi.fn((_novelId: string) =>
    of({ dequeued: 0, cancelled: 1, failed: 0 }),
  );
  const listRunHistory = vi.fn(options.runHistory ?? (() => of([])));
  const socket = {
    status: signal<SocketStatus>('disconnected'),
    events$: new Subject<ToolEventMessage>(),
    reconnected$: new Subject<void>(),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: NOTIFICATION_SOCKET, useValue: socket },
      {
        provide: NovelsApiService,
        useValue: {
          get: () =>
            of(
              toNovelRow({
                id: 'n1',
                title: 'Truyện A',
                sourceLanguage: 'zh-CN',
                targetLanguage: 'vi',
              }),
            ),
        },
      },
      { provide: GenreApiService, useValue: { list: () => of([]), ofNovel: () => of([]) } },
      { provide: GlossaryApiService, useValue: { list: () => of([]) } },
      {
        provide: PublicationApiService,
        useValue: {
          get: () =>
            of({
              publication: null,
              rightsStatus: 'UNKNOWN',
              published: null,
              readerAvailable: true,
            }),
        },
      },
      { provide: ChapterStatusApiService, useValue: { list } },
      { provide: WorkflowRunHistoryApiService, useValue: { listRuns: listRunHistory } },
      {
        provide: TranslationPipelineApiService,
        useValue: {
          runKinds: vi.fn(() => of([])),
          translate,
          retryWaiting,
          stopWaiting,
          cancelRun,
          stopNovel,
          getStatus: () => of({ pipelineId: 'p1', jobs: [{ workflow: 'QA', status: 'PASSED' }] }),
        },
      },
      {
        provide: PermissionService,
        useValue: {
          has: (p: string) =>
            (!!options.canExecute && p === 'NOVEL_TRANSLATE_EXECUTE') ||
            (!!options.canRead && p === 'NOVEL_TRANSLATE_READ'),
        },
      },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            paramMap: convertToParamMap({ novelId: 'n1' }),
            queryParamMap: convertToParamMap(options.queryTab ? { tab: options.queryTab } : {}),
          },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(NovelDetailPage);
  // The first pass runs the loading effect, the second renders its rows.
  fixture.detectChanges();
  fixture.detectChanges();
  return {
    fixture,
    list,
    socket,
    translate,
    retryWaiting,
    stopWaiting,
    cancelRun,
    stopNovel,
    listRunHistory,
    text: () => (fixture.nativeElement as HTMLElement).textContent ?? '',
  };
}

function buttons(fixture: ComponentFixture<NovelDetailPage>, label: string) {
  return fixture.debugElement
    .queryAll(By.directive(Button))
    .filter((de) => (de.componentInstance as Button).label === label);
}

describe('NovelDetailPage', () => {
  it('shows the translate button only with NOVEL_TRANSLATE_EXECUTE', () => {
    expect(buttons(setup().fixture, 'novelTranslate.chapters.retranslate')).toHaveLength(0);
    expect(
      buttons(setup({ canExecute: true }).fixture, 'novelTranslate.chapters.retranslate').length,
    ).toBeGreaterThan(0);
  });

  it('shows each chapter state, why it needs review and its issue count', () => {
    const { text } = setup();
    expect(text()).toContain('Truyện A');
    expect(text()).toContain('Cần xem');
    expect(text()).toContain('QA chưa đạt');
    expect(text()).toContain('2 lỗi');
  });

  it('loads chapter run history only after its button is opened', () => {
    const { fixture, listRunHistory } = setup();
    expect(listRunHistory).not.toHaveBeenCalled();

    fixture.componentInstance['openRunHistory'](row);
    fixture.detectChanges();

    expect(listRunHistory).toHaveBeenCalledOnce();
    expect(listRunHistory).toHaveBeenCalledWith('n1/000001');
  });

  it('does not open history for a chapter that has never been translated', () => {
    const { fixture, listRunHistory } = setup();
    fixture.componentInstance['openRunHistory']({ ...row, state: 'NOT_TRANSLATED' });
    fixture.detectChanges();

    expect(listRunHistory).not.toHaveBeenCalled();
    expect(fixture.componentInstance['runHistoryOpen']()).toBe(false);
  });

  it('confirms a run cancellation, sends it, and reloads chapter history', async () => {
    const activeRun = {
      runId: 'run-1',
      flowKey: 'translation.chapter',
      version: 3,
      status: 'RUNNING',
      reason: null,
      createdAt: '2026-12-30T10:00:00Z',
      finishedAt: null,
      waitingReason: null,
      waitingUntil: null,
    };
    const { fixture, listRunHistory, cancelRun } = setup({
      canExecute: true,
      runHistory: () => of([activeRun]),
    });
    const confirm = vi
      .spyOn(TestBed.inject(ConfirmDialogService), 'confirm')
      .mockResolvedValue(true);
    const cancel = Reflect.get(fixture.componentInstance, 'onCancelRun') as (
      run: typeof activeRun,
    ) => Promise<void>;

    fixture.componentInstance['openRunHistory'](row);
    await cancel.call(fixture.componentInstance, activeRun);

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'novelTranslate.runHistory.cancelTitle',
        confirmText: 'novelTranslate.runHistory.cancel',
        variant: 'danger',
      }),
    );
    expect(cancelRun).toHaveBeenCalledWith('n1', 'run-1');
    expect(listRunHistory).toHaveBeenCalledTimes(2);
  });

  it('does not send a run cancellation when confirmation is declined', async () => {
    const activeRun = {
      runId: 'run-1',
      flowKey: 'translation.chapter',
      version: 3,
      status: 'RUNNING',
      reason: null,
      createdAt: '2026-12-30T10:00:00Z',
      finishedAt: null,
      waitingReason: null,
      waitingUntil: null,
    };
    const { fixture, cancelRun } = setup({ canExecute: true });
    vi.spyOn(TestBed.inject(ConfirmDialogService), 'confirm').mockResolvedValue(false);
    const cancel = Reflect.get(fixture.componentInstance, 'onCancelRun') as (
      run: typeof activeRun,
    ) => Promise<void>;

    await cancel.call(fixture.componentInstance, activeRun);

    expect(cancelRun).not.toHaveBeenCalled();
  });

  it('confirms stopping all and reports how many runs could not be cancelled', async () => {
    const { fixture, stopNovel } = setup({ canExecute: true });
    const confirm = vi
      .spyOn(TestBed.inject(ConfirmDialogService), 'confirm')
      .mockResolvedValue(true);
    stopNovel.mockReturnValue(of({ dequeued: 2, cancelled: 3, failed: 2 }));
    const stopAll = Reflect.get(fixture.componentInstance, 'onStopAll') as () => Promise<void>;

    await stopAll.call(fixture.componentInstance);

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'novelTranslate.stopAll.title',
        confirmText: 'novelTranslate.stopAll.action',
        variant: 'danger',
      }),
    );
    expect(stopNovel).toHaveBeenCalledWith('n1');
    expect(TestBed.inject(ToastService).messages()).toContainEqual(
      expect.objectContaining({
        severity: 'error',
        detail: 'Không huỷ được 2 lượt.',
      }),
    );
  });

  it('does not stop a novel when confirmation is declined', async () => {
    const { fixture, stopNovel } = setup({ canExecute: true });
    vi.spyOn(TestBed.inject(ConfirmDialogService), 'confirm').mockResolvedValue(false);
    const stopAll = Reflect.get(fixture.componentInstance, 'onStopAll') as () => Promise<void>;

    await stopAll.call(fixture.componentInstance);

    expect(stopNovel).not.toHaveBeenCalled();
  });

  it('clears loaded history and selected chapter when the drawer closes', () => {
    const historyRun = {
      runId: 'run-1',
      flowKey: 'translation.chapter',
      version: 3,
      status: 'FAILED',
      reason: 'AI_ERROR',
      createdAt: '2026-12-30T10:00:00Z',
      finishedAt: '2026-12-30T10:02:00Z',
      waitingReason: null,
      waitingUntil: null,
    };
    const { fixture } = setup({ runHistory: () => of([historyRun]) } as Parameters<typeof setup>[0]);
    fixture.componentInstance['openRunHistory'](row);
    fixture.detectChanges();
    expect(fixture.componentInstance['runHistory'].runs()).toEqual([historyRun]);

    fixture.componentInstance['onRunHistoryOpenChange'](false);
    fixture.detectChanges();

    expect(fixture.componentInstance['runHistoryOpen']()).toBe(false);
    expect(fixture.componentInstance['runHistoryChapter']()).toBeNull();
    expect(fixture.componentInstance['runHistory'].runs()).toEqual([]);
  });

  it('reads the chapter filter from status and preserves tab when changing filters', () => {
    const { fixture, list } = setup();
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance['onFilter']('NEEDS_REVIEW');
    expect(list).toHaveBeenLastCalledWith('n1', 0, 20, 'NEEDS_REVIEW');
    expect(navigation).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { status: 'NEEDS_REVIEW' }, queryParamsHandling: 'merge', replaceUrl: true }));
    fixture.componentInstance['jump'](1);
    expect(navigation).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: { status: null } }));
  });

  it('translates the first chapter that has no translation yet', () => {
    const next: ChapterStatusRow = {
      ...row,
      chapterId: '000002',
      state: 'NOT_TRANSLATED',
      hasTranslation: false,
    };
    const { fixture, list, translate } = setup({ canExecute: true, list: () => page([next]) });
    fixture.componentInstance['translateNext']();
    expect(list).toHaveBeenLastCalledWith('n1', 0, 1, 'NOT_TRANSLATED', true);
    expect(translate).toHaveBeenCalledWith('n1', '000002', false);
  });

  it('has a tab each for terms, genres and publishing, only for readers', () => {
    expect(setup().text()).not.toContain('Thuật ngữ');
    const { fixture, text } = setup({ canRead: true });
    for (const [tab, shown] of [
      ['terms', 'nt-glossary-tab'],
      ['genres', 'nt-genres-tab'],
      ['publish', 'nt-publish-tab'],
    ]) {
      fixture.componentInstance['tab'].set(tab);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector(shown)).not.toBeNull();
    }
    expect(text()).toContain('Thể loại');
  });

  it('falls back to the chapter table for the removed facts tab URL', () => {
    const { fixture } = setup({ canRead: true, queryTab: 'facts' });
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('nt-chapter-table')).not.toBeNull();
    expect(host.querySelector('nt-facts-tab')).toBeNull();
  });

  it('asks for the first page again when the state filter changes', () => {
    const { fixture, list } = setup();
    fixture.componentInstance['onPage']({ page: 3, size: 20, totalElements: 200 });
    fixture.componentInstance['onFilter']('NEEDS_REVIEW');
    expect(list).toHaveBeenLastCalledWith('n1', 0, 20, 'NEEDS_REVIEW');
    fixture.componentInstance['onFilter'](null);
    expect(list).toHaveBeenLastCalledWith('n1', 0, 20, null);
  });

  it('asks for the page size picked in the paginator', () => {
    const { fixture, list } = setup();
    expect(list).toHaveBeenLastCalledWith('n1', 0, 20, null);
    fixture.componentInstance['onPage']({ page: 1, size: 5, totalElements: 200 });
    expect(list).toHaveBeenLastCalledWith('n1', 1, 5, null);
  });

  it('shows the error instead of an empty list when loading fails', () => {
    const { fixture } = setup({ list: () => throwError(() => new Error('down')) });
    expect(fixture.componentInstance['error']()).toBe('Không tải được danh sách chương.');
  });

  const pipelineEvent = (type: string): ToolEventMessage => ({
    source: 'novel-translate-service',
    event: { eventId: type, type, resource: { kind: 'translation.pipeline', id: 'p1' } },
  });

  it('reloads the chapters when a pipeline event arrives, and again when it finishes', () => {
    vi.useFakeTimers();
    try {
      const { fixture, list, socket } = setup();
      socket.status.set('connected');
      fixture.debugElement.injector.get(TranslationPipelineStore).trigger('n1', '000001');
      fixture.detectChanges();
      const before = list.mock.calls.length;
      socket.events$.next(pipelineEvent('translation.pipeline.finished'));
      vi.advanceTimersByTime(500);
      fixture.detectChanges();
      expect(list.mock.calls.length).toBeGreaterThan(before);
      expect(fixture.debugElement.injector.get(TranslationPipelineStore).finished()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('never polls on its own, connected or not; offline shows a refresh button', () => {
    vi.useFakeTimers();
    try {
      const { fixture, list, socket, text } = setup({
        list: () => page([{ ...row, state: 'TRANSLATING' }]),
      });
      socket.status.set('connected');
      fixture.detectChanges();
      expect(text()).not.toContain('Làm mới');
      const before = list.mock.calls.length;
      vi.advanceTimersByTime(60_000);
      socket.status.set('disconnected');
      fixture.detectChanges();
      vi.advanceTimersByTime(60_000);
      expect(list.mock.calls.length).toBe(before);
      expect(text()).toContain('Làm mới');
    } finally {
      vi.useRealTimers();
    }
  });

  it('retries a failed event reload a few times, and a success clears the earlier error', () => {
    vi.useFakeTimers();
    try {
      let failing = true;
      const { fixture, list, socket } = setup({
        list: () =>
          new Observable((subscriber) => {
            if (failing) subscriber.error(new Error('down'));
            else {
              page([row]).subscribe(subscriber);
            }
          }),
      });
      expect(fixture.componentInstance['error']()).not.toBeNull();
      socket.status.set('connected');
      socket.reconnected$.next();
      vi.advanceTimersByTime(500);
      failing = false;
      vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
      expect(fixture.componentInstance['error']()).toBeNull();
      expect(fixture.componentInstance['rows']()).toEqual([row]);
      const settled = list.mock.calls.length;
      vi.advanceTimersByTime(60_000);
      expect(list.mock.calls.length).toBe(settled);
    } finally {
      vi.useRealTimers();
    }
  });

  it('says what to do about a chapter that needs review', () => {
    expect(setup().text()).toContain('bấm Đọc để xem chỗ sai');
    const broken = setup({ list: () => page([{ ...row, reason: 'TECHNICAL', issueCount: 0 }]) });
    expect(broken.text()).toContain('bấm Dịch lại');
  });

  it('names the step a chapter is in', () => {
    const { text } = setup({
      list: () => page([{ ...row, state: 'TRANSLATING', reason: undefined, step: 'EDIT' }]),
    });
    expect(text()).toContain('Đang sửa lỗi');
  });

  it('opens the reading page, only for a chapter that has a translation', () => {
    const { fixture } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    buttons(fixture, 'novelTranslate.chapters.read')[0].componentInstance.buttonClick.emit();
    expect(navigate).toHaveBeenCalledWith(['/novel-translate/novels/n1/chapters/000001']);

    const none = setup({
      list: () => page([{ ...row, state: 'NOT_TRANSLATED', hasTranslation: false }]),
    });
    expect(buttons(none.fixture, 'novelTranslate.chapters.read')).toHaveLength(0);
  });

  it('asks before translating an approved chapter again', () => {
    const approved: ChapterStatusRow = { ...row, state: 'APPROVED', reason: undefined };
    const { fixture, translate } = setup({ list: () => page([approved]) });
    const component = fixture.componentInstance;
    component['onTranslate'](approved);
    expect(translate).not.toHaveBeenCalled();
    expect(component['confirming']()).toEqual(approved);
    component['confirmTranslate']();
    expect(translate).toHaveBeenCalledWith(expect.any(String), approved.chapterId, true);
    expect(component['confirming']()).toBeNull();
  });

  it('retries a waiting chapter immediately', async () => {
    const waiting: ChapterStatusRow = {
      ...row,
      state: 'TRANSLATING',
      waiting: { stepName: 'Chấm', reason: 'MODEL_UNAVAILABLE', until: null },
    };
    const { fixture, retryWaiting } = setup({ canExecute: true, list: () => page([waiting]) });

    await fixture.componentInstance['onRetryWaiting'](waiting);

    expect(retryWaiting).toHaveBeenCalledWith('n1', waiting.chapterId);
  });

  it('requires confirmation before stopping a waiting chapter', async () => {
    const waiting: ChapterStatusRow = {
      ...row,
      state: 'TRANSLATING',
      waiting: { stepName: 'Chấm', reason: 'MODEL_UNAVAILABLE', until: null },
    };
    const { fixture, stopWaiting } = setup({ canExecute: true, list: () => page([waiting]) });
    const confirm = vi
      .spyOn(TestBed.inject(ConfirmDialogService), 'confirm')
      .mockResolvedValue(true);

    await fixture.componentInstance['onStopWaiting'](waiting);

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'novelTranslate.waiting.stopTitle',
        message: 'novelTranslate.waiting.stopBody',
        confirmText: 'novelTranslate.waiting.stop',
        variant: 'danger',
      }),
    );
    expect(stopWaiting).toHaveBeenCalledWith('n1', waiting.chapterId);
  });

  it('does not stop a waiting chapter when confirmation is cancelled', async () => {
    const waiting: ChapterStatusRow = {
      ...row,
      state: 'TRANSLATING',
      waiting: { stepName: 'Chấm', reason: 'MODEL_UNAVAILABLE', until: null },
    };
    const { fixture, stopWaiting } = setup({ canExecute: true, list: () => page([waiting]) });
    vi.spyOn(TestBed.inject(ConfirmDialogService), 'confirm').mockResolvedValue(false);

    await fixture.componentInstance['onStopWaiting'](waiting);

    expect(stopWaiting).not.toHaveBeenCalled();
  });

  it('jumps to the page that holds the chapter number typed, and marks its row', () => {
    const { fixture, list } = setup({
      list: () => page([{ ...row, chapterId: '000045', position: 45 }]),
    });
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>('.nt-jump input')!;
    input.value = '45';
    input.dispatchEvent(new Event('input'));
    host.querySelector('.nt-jump')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(list).toHaveBeenLastCalledWith('n1', 2, 20, null);
    expect(host.querySelector('.nt-chapter.is-target')).not.toBeNull();
  });

  it('opens the history from the chapter row and goes to the chosen timeline', () => {
    const run = { runId: 'run-1', flowKey: 'translation.chapter', version: 3, status: 'DONE', reason: 'COMPLETED',
      createdAt: '2026-12-30T10:00:00Z', finishedAt: '2026-12-30T10:02:00Z', waitingReason: null, waitingUntil: null };
    const { fixture, listRunHistory } = setup({ runHistory: () => of([run]) });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label="Xem lịch sử chạy chương"]',
    );
    button?.click();
    fixture.detectChanges();
    expect(listRunHistory).toHaveBeenCalledWith('n1/000001');

    fixture.debugElement.query(By.css('nt-run-history')).triggerEventHandler('viewTimeline', run);

    expect(navigate).toHaveBeenCalledWith(['/workflow/runs', 'run-1']);
  });
});

import { ToastService } from '@core/notifications/toast.service';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreadsApiService } from '../api/threads-api.service';
import { toThread } from '../models/thread/thread.mapper';
import { toAiJob } from '../models/ai-job/ai-job.mapper';
import { AiJobsStore } from './ai-jobs.store';
import { RunReportStore } from './run-report.store';
import { COMMENT_DRAFT_STORAGE, ThreadsStore } from './threads.store';

const th = (id: string, status: string, anchor: Record<string, unknown> = { type: 'RUN', ref: {} }, extra: Record<string, unknown> = {}) =>
  toThread({ id, runId: 'r1', setupCode: 'S', anchor, status, messages: [{ id: 'm', author: { type: 'USER', name: 'u' }, body: 'x', createdAt: '2026-01-01T00:00:00Z' }], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...extra });
const item = (id: string) => ({ type: 'REVIEW_ITEM', ref: `rev_1#${id}`, params: { reviewId: 'rev_1', itemId: id } });

describe('ThreadsStore', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let storage: Storage;
  let finished$: Subject<unknown>;
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage;
  };
  const runStoreStub = () => {
    const s = signal<string | null>(null);
    return { selectedItemId: s, selectReviewItem: vi.fn((id: string | null) => s.set(id)) };
  };
  let runStore: ReturnType<typeof runStoreStub>;

  beforeEach(() => {
    storage = mem();
    finished$ = new Subject();
    runStore = runStoreStub();
    api = {
      searchThreads: vi.fn().mockReturnValue(of({ items: [th('t1', 'AI_REPLIED', item('i2')), th('t2', 'AWAITING_AI', item('i3')), th('t3', 'RESOLVED')], totalElements: 3 })),
      createThread: vi.fn(), replyThread: vi.fn(), resolveThread: vi.fn(), reopenThread: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        ThreadsStore,
        { provide: ThreadsApiService, useValue: api },
        { provide: RunReportStore, useValue: runStore },
        { provide: AiJobsStore, useValue: { finished$ } },
        { provide: COMMENT_DRAFT_STORAGE, useValue: storage },
      ],
    });
  });
  const load = () => { const s = TestBed.inject(ThreadsStore); s.loadForRun('r1'); return s; };

  it('loadForRun: danh sách, số đếm theo trạng thái, nhóm theo chỗ gắn', () => {
    const s = load();
    expect(s.threads().length).toBe(3);
    expect(s.counts()).toEqual({ AWAITING_AI: 1, AI_REPLIED: 1, RESOLVED: 1 });
    expect(s.groups().length).toBe(3);
    s.setStatusFilter('RESOLVED');
    expect(s.visibleThreads().map((t) => t.id)).toEqual(['t3']);
  });

  it('openComposer đặt chỗ gắn đúng và nạp nháp đã lưu', () => {
    const s = load();
    storage.setItem('tb.draft.r1.REVIEW_ITEM:reviewItemId=i2', 'nháp cũ');
    s.openComposer({ type: 'REVIEW_ITEM', ref: { reviewItemId: 'i2' } });
    expect(s.composer().anchor?.ref).toEqual({ reviewItemId: 'i2' });
    expect(s.composer().body).toBe('nháp cũ');
  });

  it('submit: body không có tác giả; luồng mới đứng đầu, AWAITING_AI, nháp bị xoá', () => {
    const s = load();
    s.openComposer({ type: 'REVIEW_ITEM', ref: { reviewItemId: 'i2' } });
    s.setComposerBody('  câu hỏi  ');
    s.saveDraftNow();
    api['createThread'].mockReturnValue(of(th('t9', 'AWAITING_AI', item('i2'))));
    let ok = false;
    s.submit('  câu hỏi  ').subscribe((v) => (ok = v));
    expect(ok).toBe(true);
    const sent = api['createThread'].mock.calls[0][0];
    expect(sent).toEqual({ runId: 'r1', anchor: { type: 'REVIEW_ITEM', ref: { reviewItemId: 'i2' } }, body: 'câu hỏi' });
    expect(Object.keys(sent)).not.toContain('author');
    expect(s.threads()[0].id).toBe('t9');
    expect(s.threads()[0].status).toBe('AWAITING_AI');
    expect(storage.getItem('tb.draft.r1.REVIEW_ITEM:reviewItemId=i2')).toBeNull();
    expect(s.composer().open).toBe(false);
  });

  it('submit rỗng hoặc chưa mở composer → không gọi API', () => {
    const s = load();
    let ok: boolean | null = null;
    s.submit('x').subscribe((v) => (ok = v));
    expect(ok).toBe(false);
    s.openComposer({ type: 'RUN', ref: {} });
    s.submit('   ').subscribe((v) => (ok = v));
    expect(api['createThread']).not.toHaveBeenCalled();
  });

  it('submit lỗi → giữ composer và nội dung, báo lỗi', () => {
    const s = load();
    s.openComposer({ type: 'RUN', ref: {} });
    s.setComposerBody('abc');
    api['createThread'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403, error: { errorCode: 'FORBIDDEN', errorMessage: 'Không có quyền' } })));
    let ok = true;
    s.submit('abc').subscribe((v) => (ok = v));
    expect(ok).toBe(false);
    expect(s.composer().open).toBe(true);
    expect(s.composer().body).toBe('abc');
    expect(s.actionError()).toBe('Không có quyền');
    expect(s.isSaving()).toBe(false);
  });

  it('reply trên luồng AI_REPLIED → AWAITING_AI', () => {
    const s = load();
    api['replyThread'].mockReturnValue(of(th('t1', 'AWAITING_AI', item('i2'))));
    s.reply('t1', 'hỏi tiếp').subscribe();
    expect(s.threads().find((t) => t.id === 't1')?.status).toBe('AWAITING_AI');
    expect(api['replyThread']).toHaveBeenCalledWith('t1', 'hỏi tiếp');
  });

  it('resolve cần kết luận; reopen đưa luồng ra khỏi RESOLVED', () => {
    const s = load();
    let ok = true;
    s.resolve('t1', '  ').subscribe((v) => (ok = v));
    expect(ok).toBe(false);
    api['resolveThread'].mockReturnValue(of(th('t1', 'RESOLVED', item('i2'), { conclusion: 'xong' })));
    s.resolve('t1', 'xong').subscribe();
    expect(s.threads().find((t) => t.id === 't1')?.conclusion).toBe('xong');
    api['reopenThread'].mockReturnValue(of(th('t1', 'AWAITING_AI', item('i2'))));
    s.reopen('t1').subscribe();
    expect(s.counts().RESOLVED).toBe(1);
  });

  it('chọn ý i2 → luồng gắn i2 được chọn', () => {
    const s = load();
    runStore.selectReviewItem('i2');
    expect(s.selectedThreadId()).toBe('t1');
    runStore.selectReviewItem('i3');
    expect(s.selectedThreadId()).toBe('t2');
    runStore.selectReviewItem('i-khong-co-luong');
    expect(s.selectedThreadId()).toBeNull();
  });

  it('chọn luồng gắn i3 → RunReportStore.selectReviewItem("i3")', () => {
    const s = load();
    s.selectThread('t2');
    expect(runStore.selectReviewItem).toHaveBeenCalledWith('i3');
    expect(s.selectedThreadId()).toBe('t2');
  });

  it('một ý có nhiều luồng: chọn luồng thứ hai không bị đè về luồng đầu', () => {
    api['searchThreads'].mockReturnValue(of({ items: [th('a', 'AI_REPLIED', item('i2')), th('b', 'AI_REPLIED', item('i2'))], totalElements: 2 }));
    const s = load();
    s.selectThread('b');
    expect(s.selectedThreadId()).toBe('b');
  });

  it('chọn luồng không gắn ý review (RUN) không đụng ý đang chọn', () => {
    const s = load();
    s.selectThread('t3');
    expect(runStore.selectReviewItem).not.toHaveBeenCalled();
  });

  it('itemThreadCounts đếm theo ý', () => {
    const s = load();
    expect(s.itemThreadCounts()).toEqual({ i2: 1, i3: 1 });
    expect(s.threadsForItem('i2')().length).toBe(1);
  });

  it('job REPLY_THREADS xong → tải lại danh sách', () => {
    load();
    api['searchThreads'].mockClear();
    finished$.next(toAiJob({ id: 'j', type: 'REPLY_THREADS', status: 'SUCCEEDED', target: {}, targetKey: 'k', createdAt: '2026-01-01T00:00:00Z' }));
    expect(api['searchThreads']).toHaveBeenCalledTimes(1);
  });

  it('lỗi tải → error là thông điệp backend', () => {
    api['searchThreads'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { errorCode: 'X', errorMessage: 'Lỗi máy chủ' } })));
    const s = load();
    expect(s.error()).toBe('Lỗi máy chủ');
  });

  it('AI trả lời xong mà tải lại lỗi → giữ luồng, đánh dấu dữ liệu cũ', () => {
    const s = load();
    api['searchThreads']!.mockReturnValue(throwError(() => new Error('x')));
    finished$.next({ type: 'REPLY_THREADS' });
    expect(s.threads().length).toBe(3);
    expect(s.error()).toBeNull();
    expect(s.stale()).toBe(true);
  });

  it('trả lời và mở lại lỗi → toast, không ghi actionError', () => {
    const s = load();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error').mockImplementation(() => undefined);
    api['replyThread']!.mockReturnValue(throwError(() => new Error('x')));
    api['reopenThread']!.mockReturnValue(throwError(() => new Error('x')));
    s.reply('t1', 'ok').subscribe();
    s.reopen('t3').subscribe();
    expect(toast).toHaveBeenCalledTimes(2);
    expect(s.actionError()).toBeNull();
  });
});

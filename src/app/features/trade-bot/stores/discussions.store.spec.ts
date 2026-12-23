import { ToastService } from '@core/notifications/toast.service';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreadsApiService } from '../api/threads-api.service';
import { toThread } from '../models/thread/thread.mapper';
import { criteriaFromQuery } from '../pages/discussions/discussions.vm';
import { AiJobsStore } from './ai-jobs.store';
import { AwaitingThreadsService } from './awaiting-threads.service';
import { DiscussionsStore } from './discussions.store';

const th = (id: string, setupCode: string, status: string) =>
  toThread({ id, runId: 'r1', setupCode, anchor: { type: 'RUN', ref: {} }, status, messages: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
const page = (items: ReturnType<typeof th>[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 });

describe('DiscussionsStore', () => {
  let api: Record<'searchThreads' | 'getThreadCounts' | 'getThread' | 'replyThread' | 'resolveThread', ReturnType<typeof vi.fn>>;
  let finished$: Subject<{ type: string }>;
  let badge: { set: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    finished$ = new Subject();
    badge = { set: vi.fn() };
    api = {
      searchThreads: vi.fn().mockReturnValue(of(page([th('a', 'S1', 'AWAITING_AI'), th('b', 'S2', 'AI_REPLIED')]))),
      getThreadCounts: vi.fn().mockReturnValue(of({ AWAITING_AI: 2, AI_REPLIED: 1, RESOLVED: 4 })),
      getThread: vi.fn().mockReturnValue(of(th('z', 'S9', 'AWAITING_AI'))),
      replyThread: vi.fn().mockReturnValue(of(th('a', 'S1', 'AWAITING_AI'))),
      resolveThread: vi.fn().mockReturnValue(of(th('b', 'S2', 'RESOLVED'))),
    };
    TestBed.configureTestingModule({
      providers: [DiscussionsStore, { provide: ThreadsApiService, useValue: api }, { provide: AiJobsStore, useValue: { finished$ } }, { provide: AwaitingThreadsService, useValue: badge }],
    });
  });

  it('mặc định lọc AWAITING_AI,AI_REPLIED; awaitingCount lấy từ counts và cập nhật badge', () => {
    const s = TestBed.inject(DiscussionsStore);
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    expect(api.searchThreads).toHaveBeenCalledWith({ status: 'AWAITING_AI,AI_REPLIED', setupCode: null, runId: null, days: null, page: 0, size: 20 });
    expect(s.awaitingCount()).toBe(2);
    expect(badge.set).toHaveBeenCalledWith(2);
    expect(s.groups().map((g) => g.setupCode)).toEqual(['S1', 'S2']);
  });

  it('đang lọc thì số đếm theo bộ lọc nhưng không ghi vào badge toàn hệ thống', () => {
    const s = TestBed.inject(DiscussionsStore);
    s.loadPage(criteriaFromQuery(new URLSearchParams('setupCode=S1&days=7')));
    expect(api.getThreadCounts).toHaveBeenCalledWith({ setupCode: 'S1', runId: null, days: 7 });
    expect(s.counts()?.AWAITING_AI).toBe(2);
    expect(badge.set).not.toHaveBeenCalled();
  });

  it('rỗng → isEmpty; lỗi → error và không còn loading', () => {
    const s = TestBed.inject(DiscussionsStore);
    api.searchThreads.mockReturnValue(of(page([])));
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    expect(s.isEmpty()).toBe(true);
    api.searchThreads.mockReturnValue(throwError(() => new Error('x')));
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    expect(s.error()).toBeTruthy();
    expect(s.isLoading()).toBe(false);
    expect(s.isEmpty()).toBe(false);
  });

  it('chốt luồng: gọi API rồi tải lại; lỗi thì ghi actionError và trả false', () => {
    const s = TestBed.inject(DiscussionsStore);
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    let ok: boolean | undefined;
    s.resolve('b', 'kết luận').subscribe((v) => (ok = v));
    expect(api.resolveThread).toHaveBeenCalledWith('b', 'kết luận');
    expect(ok).toBe(true);
    expect(api.searchThreads).toHaveBeenCalledTimes(2);
    api.resolveThread.mockReturnValue(throwError(() => new Error('x')));
    s.resolve('a', 'hi').subscribe((v) => (ok = v));
    expect(ok).toBe(false);
    expect(s.actionError()).toBeTruthy();
  });

  it('job REPLY_THREADS xong → tải lại; job loại khác thì không', () => {
    const s = TestBed.inject(DiscussionsStore);
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    finished$.next({ type: 'REVIEW_RUN' });
    expect(api.searchThreads).toHaveBeenCalledTimes(1);
    finished$.next({ type: 'REPLY_THREADS' });
    expect(api.searchThreads).toHaveBeenCalledTimes(2);
  });

  it('threadById ưu tiên danh sách; link trực tiếp ngoài trang thì tải riêng', () => {
    const s = TestBed.inject(DiscussionsStore);
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    expect(s.threadById('a')?.id).toBe('a');
    expect(s.threadById('z')).toBeNull();
    s.ensureThread('z');
    expect(s.threadById('z')?.setupCode).toBe('S9');
    expect(s.threadById(null)).toBeNull();
  });

  it('AI trả lời xong mà tải lại lỗi → giữ danh sách, đánh dấu dữ liệu cũ', () => {
    const s = TestBed.inject(DiscussionsStore);
    s.loadPage(criteriaFromQuery(new URLSearchParams()));
    api.searchThreads.mockReturnValue(throwError(() => new Error('x')));
    finished$.next({ type: 'REPLY_THREADS' });
    expect(s.threads().length).toBe(2);
    expect(s.error()).toBeNull();
    expect(s.stale()).toBe(true);
  });

  it('gửi trả lời lỗi → toast, không ghi actionError', () => {
    const s = TestBed.inject(DiscussionsStore);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error').mockImplementation(() => undefined);
    api.replyThread.mockReturnValue(throwError(() => new Error('x')));
    s.reply('a', 'nội dung').subscribe();
    expect(toast).toHaveBeenCalledWith('tradeBot.common.saveFailed');
    expect(s.actionError()).toBeNull();
  });
});

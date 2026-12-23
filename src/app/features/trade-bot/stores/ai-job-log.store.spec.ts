import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { toAiJob, toAiJobCall } from '../models/ai-job/ai-job.mapper';
import { AiJobLogStore, LOG_POLL_INTERVAL_MS } from './ai-job-log.store';

const job = (status = 'RUNNING', id = 'j1') => toAiJob({ id, type: 'REVIEW_RUN', target: { runId: 'r1' }, status, limits: { apiCalls: 60, backtests: 0 }, usage: { apiCalls: 3, backtests: 0 }, createdAt: '2026-01-01T00:00:00Z' });
const call = (seq: number, rejected: unknown = null) => toAiJobCall({ seq, at: '2026-01-01T00:00:00Z', method: 'GET', path: `/p${seq}`, status: 200, elapsedMs: 5, summary: 'OK', rejected });
const pg = (items: ReturnType<typeof call>[], page: number, totalPages: number) => ({ items, page, size: 2, totalElements: 4, totalPages, counts: null });

describe('AiJobLogStore', () => {
  let api: Record<'getJob' | 'listCalls' | 'searchJobs' | 'stopJob', ReturnType<typeof vi.fn>>;
  let live$: Subject<Record<string, unknown>>;
  let fallback: ReturnType<typeof signal<boolean>>;

  beforeEach(() => {
    vi.useFakeTimers();
    live$ = new Subject();
    fallback = signal(false);
    api = {
      getJob: vi.fn().mockReturnValue(of(job())),
      listCalls: vi.fn((_: string, p: number) => of(p === 0 ? pg([call(1), call(2)], 0, 2) : pg([call(3), call(4, { code: 'X', reason: 'no' })], 1, 2))),
      searchJobs: vi.fn().mockReturnValue(of(pg([], 0, 1) && { items: [job('SUCCEEDED', 'j1'), job('FAILED', 'j2')], page: 0, size: 6, totalElements: 2, totalPages: 1, counts: null })),
      stopJob: vi.fn().mockReturnValue(of(job('STOPPED'))),
    };
    TestBed.configureTestingModule({
      providers: [AiJobLogStore, { provide: AiJobsApiService, useValue: api }, { provide: TRADE_BOT_REALTIME, useValue: { status: signal('connected'), fallback, watch: () => live$.asObservable() } }],
    });
  });

  it('tải job, trang log đầu và job gần đây (bỏ chính job này)', () => {
    const s = TestBed.inject(AiJobLogStore);
    s.load('j1');
    expect(s.job()?.id).toBe('j1');
    expect(s.calls().map((c) => c.seq)).toEqual([1, 2]);
    expect(s.recent().map((j) => j.id)).toEqual(['j2']);
    expect(s.isActive()).toBe(true);
  });

  it('trang log 2 nối tiếp trang 1 và không trùng seq', () => {
    const s = TestBed.inject(AiJobLogStore);
    s.load('j1');
    expect(s.hasMoreCalls()).toBe(true);
    s.loadMoreCalls();
    expect(s.calls().map((c) => c.seq)).toEqual([1, 2, 3, 4]);
    expect(s.hasMoreCalls()).toBe(false);
    expect(s.rejectedCount()).toBe(1);
    s.loadMoreCalls();
    expect(api.listCalls).toHaveBeenCalledTimes(2);
  });

  it('sự kiện CALL của BE: gộp lời gọi (bỏ seq đã có) và tải lại job để cập nhật số đã dùng', () => {
    const s = TestBed.inject(AiJobLogStore);
    s.load('j1');
    const event = (seq: number, path: string) => ({ kind: 'CALL', id: 'j1', type: 'REVIEW_RUN', status: 'RUNNING', targetKey: 'k', call: { seq, at: '2026-01-01T00:00:00Z', method: 'GET', path, status: 200, elapsedMs: 1, summary: 'OK' } });
    live$.next(event(3, '/p3'));
    live$.next(event(2, '/dup'));
    expect(s.calls().map((c) => c.seq)).toEqual([1, 2, 3]);
    expect(s.calls()[1].path).toBe('/p2');
    expect(s.job()?.target['runId']).toBe('r1');
    expect(api.getJob).toHaveBeenCalledTimes(3);
  });

  it('sự kiện STATUS của BE: tải lại job, không ghi đè bằng bản tóm tắt', () => {
    const s = TestBed.inject(AiJobLogStore);
    s.load('j1');
    api.getJob.mockReturnValue(of(job('SUCCEEDED')));
    live$.next({ kind: 'STATUS', id: 'j1', type: 'REVIEW_RUN', status: 'SUCCEEDED', targetKey: 'k' });
    expect(s.job()?.status).toBe('SUCCEEDED');
    expect(s.job()?.limits.apiCalls).toBe(60);
    expect(s.isActive()).toBe(false);
  });

  it('Dừng: gọi API và nhận trạng thái mới', () => {
    const s = TestBed.inject(AiJobLogStore);
    s.load('j1');
    s.stop();
    expect(api.stopJob).toHaveBeenCalledWith('j1');
    expect(s.job()?.status).toBe('STOPPED');
    expect(s.stopping()).toBe(false);
  });

  it('mất kết nối realtime: polling job và log mỗi 5 giây khi đang chạy', () => {
    const s = TestBed.inject(AiJobLogStore);
    s.load('j1');
    vi.advanceTimersByTime(LOG_POLL_INTERVAL_MS);
    expect(api.getJob).toHaveBeenCalledTimes(1);
    fallback.set(true);
    vi.advanceTimersByTime(LOG_POLL_INTERVAL_MS);
    expect(api.getJob).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

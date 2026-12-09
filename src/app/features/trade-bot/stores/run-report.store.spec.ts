import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewsApiService } from '../api/reviews-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { ThreadsApiService } from '../api/threads-api.service';
import { toLossAnalysis, toRun } from '../models/run/run.mapper';
import { RUN_POLL_INTERVAL_MS, RunReportStore } from './run-report.store';

const run = (status: string, extra: Record<string, unknown> = {}) => toRun({ runId: 'r1', status, mode: 'WALK_FORWARD', ...extra });

describe('RunReportStore', () => {
  let api: { getRun: ReturnType<typeof vi.fn>; getLossAnalysis: ReturnType<typeof vi.fn> };
  let visibility: 'visible' | 'hidden';

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    api = { getRun: vi.fn().mockReturnValue(of(run('RUNNING'))), getLossAnalysis: vi.fn().mockReturnValue(of(toLossAnalysis({ dimensions: [], findings: [] }))) };
    const doc = document;
    Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => visibility });
    TestBed.configureTestingModule({
      providers: [
        RunReportStore,
        { provide: RunsApiService, useValue: api },
        { provide: ThreadsApiService, useValue: { searchThreads: vi.fn().mockReturnValue(of({ items: [], totalElements: 3 })) } },
        { provide: ReviewsApiService, useValue: { listReviews: vi.fn().mockReturnValue(of([{}])) } },
        { provide: DOCUMENT, useValue: doc },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    TestBed.inject(RunReportStore).ngOnDestroy();
  });

  it('run RUNNING → getRun mỗi 5 giây; sang FAILED thì dừng và có failure', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    expect(api.getRun).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RUN_POLL_INTERVAL_MS);
    expect(api.getRun).toHaveBeenCalledTimes(2);
    api.getRun.mockReturnValue(of(run('FAILED', { errorMessage: 'Thiếu dữ liệu' })));
    vi.advanceTimersByTime(RUN_POLL_INTERVAL_MS);
    expect(s.failure()).toBe('Thiếu dữ liệu');
    const calls = api.getRun.mock.calls.length;
    vi.advanceTimersByTime(RUN_POLL_INTERVAL_MS * 3);
    expect(api.getRun.mock.calls.length).toBe(calls);
  });

  it('visibilitychange: hidden tạm dừng, visible chạy lại', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(RUN_POLL_INTERVAL_MS * 3);
    expect(api.getRun).toHaveBeenCalledTimes(1);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(RUN_POLL_INTERVAL_MS);
    expect(api.getRun).toHaveBeenCalledTimes(2);
    void s;
  });

  it('run DONE: không polling', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    vi.advanceTimersByTime(RUN_POLL_INTERVAL_MS * 3);
    expect(api.getRun).toHaveBeenCalledTimes(1);
    expect(s.isActive()).toBe(false);
  });

  it('mở tab loss hai lần → getLossAnalysis gọi một lần', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    s.setTab('loss');
    s.setTab('metrics');
    s.setTab('loss');
    expect(api.getLossAnalysis).toHaveBeenCalledTimes(1);
  });

  it('tab loss được chọn trước khi run tải xong vẫn tải khi run về', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.setTab('loss');
    expect(api.getLossAnalysis).not.toHaveBeenCalled();
    s.load('r1');
    expect(api.getLossAnalysis).toHaveBeenCalledTimes(1);
  });

  it('lỗi 404 khi tải run → error là thông điệp backend', () => {
    api.getRun.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { errorCode: 'RUN_NOT_FOUND', errorMessage: 'Không tìm thấy lần chạy' } })));
    const s = TestBed.inject(RunReportStore);
    s.load('nope');
    expect(s.error()).toBe('Không tìm thấy lần chạy');
    expect(s.run()).toBeNull();
  });

  it('đếm thảo luận và đã có review', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    expect(s.threadCount()).toBe(3);
    expect(s.hasReview()).toBe(true);
  });
});

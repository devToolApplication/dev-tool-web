import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { OpsApiService } from '../api/ops-api.service';
import type { OpsOverview } from '../models/ops/ops.model';
import { AiJobsStore } from './ai-jobs.store';
import { OPS_REFRESH_MS, OperationsStore } from './operations.store';

const overview = (o: Partial<OpsOverview> = {}): OpsOverview => ({
  updatedAt: 1,
  issues: [],
  websocket: { state: 'OK', connections: 1, streams: 2, reconnects24h: 0, latencyP95Ms: 100, staleSymbols: [] },
  sync: { lastSyncAt: 1, failing: [], weightUsed: 1, weightLimit: 10, rateLimit429: 0, rateLimit418: 0 },
  backfill: [],
  queue: [{ runId: 'r1', position: 1, setupCode: 'S', status: 'QUEUED', createdBy: 'u', byAi: false, etaSec: 5 }],
  recentFailed: [],
  wsLatencySeries: [],
  weightSeries: [],
  rateLimitEvents: [],
  sectionErrors: {},
  ...o,
});

describe('OperationsStore', () => {
  let api: { getOverview: ReturnType<typeof vi.fn>; cancelRun: ReturnType<typeof vi.fn> };
  let toast: { error: ReturnType<typeof vi.fn> };
  let visibility: 'visible' | 'hidden';

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    api = { getOverview: vi.fn().mockReturnValue(of(overview())), cancelRun: vi.fn().mockReturnValue(of(undefined)) };
    toast = { error: vi.fn() };
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    TestBed.configureTestingModule({
      providers: [
        OperationsStore,
        { provide: OpsApiService, useValue: api },
        { provide: AiJobsApiService, useValue: { searchJobs: () => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, counts: null }) } },
        { provide: AiJobsStore, useValue: { stopJob: vi.fn() } },
        { provide: ToastService, useValue: toast },
        { provide: DOCUMENT, useValue: document },
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(OperationsStore).ngOnDestroy();
    vi.useRealTimers();
  });

  it('tải ngay, làm mới mỗi 10 giây và tạm dừng khi tab ẩn', () => {
    const s = TestBed.inject(OperationsStore);
    s.start();
    expect(api.getOverview).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(OPS_REFRESH_MS);
    expect(api.getOverview).toHaveBeenCalledTimes(2);
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(OPS_REFRESH_MS * 3);
    expect(api.getOverview).toHaveBeenCalledTimes(2);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(OPS_REFRESH_MS);
    expect(api.getOverview).toHaveBeenCalledTimes(3);
  });

  it('sectionErrors.sync chỉ làm lỗi khối Đồng bộ, khối Websocket vẫn có dữ liệu', () => {
    api.getOverview.mockReturnValue(of(overview({ sync: null, sectionErrors: { sync: 'Binance không phản hồi' } })));
    const s = TestBed.inject(OperationsStore);
    s.refresh();
    expect(s.sectionError('sync')).toBe('Binance không phản hồi');
    expect(s.sectionError('websocket')).toBeNull();
    expect(s.overview()?.websocket?.state).toBe('OK');
    expect(s.error()).toBeNull();
  });

  it('lỗi cả trang: error có giá trị, dữ liệu cũ vẫn giữ khi làm mới thất bại', () => {
    const s = TestBed.inject(OperationsStore);
    s.refresh();
    api.getOverview.mockReturnValue(throwError(() => new Error('x')));
    s.refresh();
    expect(s.error()).toBeTruthy();
    expect(s.overview()).not.toBeNull();
  });

  it('huỷ run → cancelRun rồi làm mới; dòng sang CANCELLED ở lần tải kế', () => {
    const s = TestBed.inject(OperationsStore);
    s.refresh();
    api.getOverview.mockReturnValue(of(overview({ queue: [{ runId: 'r1', position: 1, setupCode: 'S', status: 'CANCELLED', createdBy: 'u', byAi: false, etaSec: null }] })));
    s.cancelRun('r1');
    expect(api.cancelRun).toHaveBeenCalledWith('r1');
    expect(s.overview()?.queue?.[0].status).toBe('CANCELLED');
    expect(s.cancelling().size).toBe(0);
  });

  it('huỷ run lỗi → toast và nhả khoá', () => {
    api.cancelRun.mockReturnValue(throwError(() => new Error('x')));
    const s = TestBed.inject(OperationsStore);
    s.cancelRun('r1');
    expect(toast.error).toHaveBeenCalled();
    expect(s.cancelling().size).toBe(0);
  });
});

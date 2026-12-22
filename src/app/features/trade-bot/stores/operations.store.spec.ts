import { TestBed } from '@angular/core/testing';
import { defer, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { OpsApiService } from '../api/ops-api.service';
import type { OpsOverview } from '../models/ops/ops.model';
import { AiJobsStore } from './ai-jobs.store';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { fakeNotificationSocket } from '../testing/fake-notification-socket';
import { OperationsStore } from './operations.store';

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
  let socket: ReturnType<typeof fakeNotificationSocket>;

  beforeEach(() => {
    vi.useFakeTimers();
    socket = fakeNotificationSocket();
    api = { getOverview: vi.fn().mockReturnValue(of(overview())), cancelRun: vi.fn().mockReturnValue(of(undefined)) };
    toast = { error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        OperationsStore,
        { provide: OpsApiService, useValue: api },
        { provide: AiJobsApiService, useValue: { searchJobs: () => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, counts: null }) } },
        { provide: AiJobsStore, useValue: { stopJob: vi.fn() } },
        { provide: ToastService, useValue: toast },
        { provide: NOTIFICATION_SOCKET, useValue: socket },
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(OperationsStore).ngOnDestroy();
    vi.useRealTimers();
  });

  it('tải ngay một lần, sau đó chỉ tải lại khi có sự kiện ops hoặc vừa nối lại', () => {
    TestBed.inject(OperationsStore).start();
    socket.status.set('disconnected');
    vi.advanceTimersByTime(60_000);
    expect(api.getOverview).toHaveBeenCalledTimes(1);
    socket.emit('ops', 'overview');
    socket.emit('ops', 'overview');
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    expect(api.getOverview).toHaveBeenCalledTimes(2);
    socket.reconnected$.next();
    vi.advanceTimersByTime(500);
    expect(api.getOverview).toHaveBeenCalledTimes(3);
  });

  it('tải lại theo sự kiện mà hỏng thì thử lại và xoá lỗi khi được', () => {
    const s = TestBed.inject(OperationsStore);
    s.start();
    let failing = true;
    api.getOverview.mockReturnValue(defer(() => (failing ? throwError(() => new Error('down')) : of(overview({ updatedAt: 2 })))));
    socket.emit('ops', 'overview');
    vi.advanceTimersByTime(500);
    failing = false;
    vi.advanceTimersByTime(5000);
    expect(s.updatedAt()).toBe(2);
    expect(s.error()).toBeNull();
  });

  it('stop() bỏ theo dõi', () => {
    const s = TestBed.inject(OperationsStore);
    s.start();
    s.stop();
    socket.emit('ops', 'overview');
    vi.advanceTimersByTime(500);
    expect(api.getOverview).toHaveBeenCalledTimes(1);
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

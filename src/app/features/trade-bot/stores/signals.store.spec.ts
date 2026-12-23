import { throwError } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { SignalsApiService } from '../api/signals-api.service';
import { toSignal } from '../models/signal/signal.mapper';
import { FakeRealtime } from '../testing/fake-realtime';
import { SIGNALS_POLL_MS, SIGNAL_NEW_HIGHLIGHT_MS, SignalsStore } from './signals.store';

const raw = (id: string, setupCode = 'S1', status = 'PENDING_ENTRY', outcome: string | null = null) => ({ id, barTime: '2026-01-01T00:00:00Z', setup: { code: setupCode, version: 1 }, instrumentId: 'BTCUSDT', side: 'SELL', status, outcome: outcome ? { state: outcome } : null, plan: { refPrice: 100, sl: 101, tp: 97 } });
const page = (items: unknown[]) => of({ items: items.map((i) => toSignal(i as never)), page: 0, size: 20, totalElements: items.length, totalPages: 1, counts: null });

describe('SignalsStore', () => {
  let rt: FakeRealtime;
  let api: { searchSignals: ReturnType<typeof vi.fn>; getSignal: ReturnType<typeof vi.fn>; getLiveSummary: ReturnType<typeof vi.fn> };
  /** Máy chủ báo realtime chỉ kèm id; chi tiết lấy qua `getSignal`. */
  const emit = (d: ReturnType<typeof raw>) => {
    api.getSignal.mockReturnValueOnce(of(toSignal(d)));
    rt.emit('/topic/signals', { signalId: d.id, setup: d.setup.code, instrumentId: d.instrumentId, status: d.status, outcomeState: d.outcome?.state ?? 'WAITING' });
  };
  const make = () => {
    TestBed.configureTestingModule({ providers: [SignalsStore, { provide: TRADE_BOT_REALTIME, useValue: rt }, { provide: SignalsApiService, useValue: api }] });
    return TestBed.inject(SignalsStore);
  };
  beforeEach(() => {
    rt = new FakeRealtime();
    api = { searchSignals: vi.fn().mockReturnValue(page([raw('a'), raw('b')])), getSignal: vi.fn(), getLiveSummary: vi.fn().mockReturnValue(of([])) };
  });
  afterEach(() => vi.useRealTimers());

  it('tín hiệu mới ở trang 0 khớp lọc → đầu bảng có is-new, sau 5 giây mất lớp', () => {
    vi.useFakeTimers();
    const s = make();
    s.loadHistory({ page: 0, size: 20 });
    emit(raw('new'));
    expect(s.rows()[0].id).toBe('new');
    expect(s.isNew('new')).toBe(true);
    expect(s.newCount()).toBe(0);
    vi.advanceTimersByTime(SIGNAL_NEW_HIGHLIGHT_MS + 10);
    expect(s.isNew('new')).toBe(false);
    expect(s.rows()[0].id).toBe('new');
  });

  it('đang ở trang 2 → newCount tăng 1, bảng không đổi', () => {
    const s = make();
    s.loadHistory({ page: 2, size: 20 });
    const before = s.rows();
    emit(raw('new'));
    expect(s.newCount()).toBe(1);
    expect(s.rows()).toBe(before);
  });

  it('đang lọc setup khác → không chèn vào bảng, chỉ tăng bộ đếm; về trang 0 thì xoá bộ đếm', () => {
    const s = make();
    s.loadHistory({ page: 0, size: 20, setupCode: 'OTHER' });
    emit(raw('new', 'S1'));
    expect(s.rows().some((r) => r.id === 'new')).toBe(false);
    expect(s.newCount()).toBe(1);
    s.loadHistory({ page: 0, size: 20, setupCode: 'OTHER' });
    expect(s.newCount()).toBe(0);
  });

  it('tín hiệu mới còn mở thì vào danh sách đang mở; đóng thì rời đi', () => {
    const s = make();
    s.loadHistory({ page: 0, size: 20 });
    emit(raw('x', 'S1', 'PENDING_ENTRY'));
    expect(s.open().map((o) => o.id)).toEqual(['x']);
    expect(s.pendingCount()).toBe(1);
    emit(raw('x', 'S1', 'ENTERED', 'WIN'));
    expect(s.open()).toEqual([]);
  });

  it('fallback true → searchSignals mỗi 30 giây; false → dừng', () => {
    vi.useFakeTimers();
    const s = make();
    s.loadHistory({ page: 0, size: 20 });
    TestBed.tick();
    api.searchSignals.mockClear();
    rt.fallback.set(true);
    TestBed.tick();
    vi.advanceTimersByTime(SIGNALS_POLL_MS * 2 + 10);
    expect(api.searchSignals.mock.calls.length).toBeGreaterThanOrEqual(2);
    api.searchSignals.mockClear();
    rt.fallback.set(false);
    TestBed.tick();
    vi.advanceTimersByTime(SIGNALS_POLL_MS * 3);
    expect(api.searchSignals).not.toHaveBeenCalled();
    expect(s.fallback()).toBe(false);
  });

  it('làm mới ngầm lỗi → giữ bảng, không hiện khung chờ, đánh dấu dữ liệu cũ; lần sau thành công thì hết', () => {
    const s = make();
    s.loadHistory({ page: 0, size: 20 });
    s.loadOpen();
    api.searchSignals.mockReturnValue(throwError(() => new Error('x')));
    s.refresh();
    expect(s.rows().map((r) => r.id)).toEqual(['a', 'b']);
    expect(s.open().length).toBe(2);
    expect(s.error()).toBeNull();
    expect(s.openError()).toBeNull();
    expect(s.isLoading()).toBe(false);
    expect(s.stale()).toBe(true);
    api.searchSignals.mockReturnValue(page([raw('c')]));
    s.refresh();
    expect(s.stale()).toBe(false);
  });

  it('tải tín hiệu đang mở lần đầu lỗi → openError, không giả là rỗng', () => {
    const s = make();
    api.searchSignals.mockReturnValue(throwError(() => new Error('x')));
    s.loadOpen();
    expect(s.openError()).toBeTruthy();
  });
});

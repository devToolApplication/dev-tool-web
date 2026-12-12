import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RunsApiService } from '../api/runs-api.service';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import { toTrade } from '../models/run/run.mapper';
import type { TradeDetail } from '../models/run/run.model';
import { TF_MS, TradesStore, parseTradeKey } from './trades.store';

/** Dựng thẳng `TradeDetail` (BE chưa trả nhóm lệnh, nên test nhóm không đi qua mapper). */
const detail = (o: Record<string, unknown>): TradeDetail => ({ mfeR: null, maeR: null, groups: [], ...o }) as unknown as TradeDetail;


const mk = (n: number, inst = 'BTCUSDT') => toTrade({ n, instrumentId: inst, entryTime: '2026-01-01T00:00:00Z', exitTime: '2026-01-01T05:00:00Z' });
const pageOf = (items: ReturnType<typeof mk>[], page: number, totalPages: number) => ({ items, page, size: 2, totalElements: 4, totalPages, counts: null });
const T0 = Date.parse('2026-01-01T00:00:00Z');

describe('TradesStore', () => {
  let runs: { searchTrades: ReturnType<typeof vi.fn>; getTrade: ReturnType<typeof vi.fn> };
  let charts: { getCandles: ReturnType<typeof vi.fn>; getTradeOverlays: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    runs = {
      searchTrades: vi.fn((_: string, c: { page: number }) => of(c.page === 0 ? pageOf([mk(1), mk(2)], 0, 2) : pageOf([mk(3), mk(4)], 1, 2))),
      getTrade: vi.fn((_: string, i: string, n: number) => of(detail({ ...mk(n, i), groups: [] }))),
    };
    charts = {
      getCandles: vi.fn().mockReturnValue(of([])),
      getTradeOverlays: vi.fn().mockReturnValue(of({ entryTime: T0, exitTime: T0 + 5 * 3_600_000, entryPrice: 1, exitPrice: 1, sl: 2, tp: 0 })),
    };
    TestBed.configureTestingModule({ providers: [TradesStore, { provide: RunsApiService, useValue: runs }, { provide: TradeChartsApiService, useValue: charts }] });
  });

  it('init tải trang 0 với bộ lọc và mở lệnh theo key', () => {
    const s = TestBed.inject(TradesStore);
    s.init('r1', { instrument: 'BTCUSDT', dimension: 'volRegime', bucket: 'LOW' }, { instrumentId: 'BTCUSDT', tradeNo: 2 });
    expect(runs.searchTrades).toHaveBeenCalledWith('r1', expect.objectContaining({ instrument: 'BTCUSDT', page: 0, size: 50 }));
    expect(s.total()).toBe(4);
    expect(s.openKey()).toEqual({ instrumentId: 'BTCUSDT', tradeNo: 2 });
    expect(s.detail()?.tradeNo).toBe(2);
  });

  it('nextTrade ở dòng cuối trang 0 tải trang 1 và mở dòng đầu', () => {
    const s = TestBed.inject(TradesStore);
    s.init('r1');
    s.openTrade({ instrumentId: 'BTCUSDT', tradeNo: 2 });
    s.nextTrade();
    expect(runs.searchTrades).toHaveBeenLastCalledWith('r1', expect.objectContaining({ page: 1 }));
    expect(s.page()).toBe(1);
    expect(s.openKey()?.tradeNo).toBe(3);
  });

  it('prevTrade ở dòng đầu trang 1 về trang 0 và mở dòng cuối; ở lệnh đầu tiên thì đứng yên', () => {
    const s = TestBed.inject(TradesStore);
    s.init('r1');
    s.setPage(1);
    s.openTrade({ instrumentId: 'BTCUSDT', tradeNo: 3 });
    s.prevTrade();
    expect(s.page()).toBe(0);
    expect(s.openKey()?.tradeNo).toBe(2);
    s.openTrade({ instrumentId: 'BTCUSDT', tradeNo: 1 });
    s.prevTrade();
    expect(s.openKey()?.tradeNo).toBe(1);
  });

  it('setTimeframe giữ centerTime và tải lại nến theo khung mới', () => {
    const s = TestBed.inject(TradesStore);
    s.init('r1');
    s.openTrade({ instrumentId: 'BTCUSDT', tradeNo: 1 });
    expect(s.centerTime()).toBe(T0);
    expect(charts.getCandles).toHaveBeenLastCalledWith({ instrumentId: 'BTCUSDT', tf: 'H1', from: T0 - 100 * TF_MS.H1, to: T0 + 5 * 3_600_000 + 30 * TF_MS.H1 });
    s.setTimeframe('H4');
    expect(s.centerTime()).toBe(T0);
    expect(charts.getCandles).toHaveBeenLastCalledWith(expect.objectContaining({ tf: 'H4', from: T0 - 100 * TF_MS.H4 }));
    s.setTimeframe('H4');
    expect(charts.getCandles).toHaveBeenCalledTimes(2);
  });

  it('đổi/xoá bộ lọc về trang 0; activeFilters bỏ giá trị rỗng', () => {
    const s = TestBed.inject(TradesStore);
    s.init('r1', { instrument: 'BTCUSDT', exitReason: 'SL' });
    expect(s.activeFilters()).toEqual([['instrument', 'BTCUSDT'], ['exitReason', 'SL']]);
    s.removeFilter('exitReason');
    expect(s.filters()).toEqual({ instrument: 'BTCUSDT' });
    expect(runs.searchTrades).toHaveBeenLastCalledWith('r1', expect.objectContaining({ page: 0 }));
    s.clearFilters();
    expect(s.activeFilters()).toEqual([]);
  });

  it('lỗi danh sách, lỗi chi tiết và lỗi nến được ghi nhận riêng', () => {
    const s = TestBed.inject(TradesStore);
    runs.searchTrades.mockReturnValue(throwError(() => new Error('x')));
    s.init('r1');
    expect(s.error()).toBeTruthy();
    expect(s.isLoading()).toBe(false);
    runs.getTrade.mockReturnValue(throwError(() => new Error('x')));
    s.openTrade({ instrumentId: 'BTCUSDT', tradeNo: 1 });
    expect(s.detailError()).toBeTruthy();
    runs.getTrade.mockReturnValue(of(detail({ ...mk(1) })));
    charts.getCandles.mockReturnValue(throwError(() => new Error('x')));
    s.openTrade({ instrumentId: 'BTCUSDT', tradeNo: 1 });
    expect(s.candlesError()).toBeTruthy();
    s.closeTrade();
    expect(s.openKey()).toBeNull();
  });

  it('parseTradeKey', () => {
    expect(parseTradeKey('BTCUSDT:12')).toEqual({ instrumentId: 'BTCUSDT', tradeNo: 12 });
    expect(parseTradeKey('bad')).toBeNull();
    expect(parseTradeKey(null)).toBeNull();
  });
});

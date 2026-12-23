import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ChartStore } from '../../stores/chart.store';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { PRICE_CHART_ADAPTER_FACTORY } from '@shared/ui/patterns/price-chart/price-chart.component';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { RunsApiService } from '../../api/runs-api.service';
import { TradeChartsApiService } from '../../api/trade-charts-api.service';
import { toTradeDetail } from '../../models/run/run.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { ChartPage } from './chart.page';

const adapter = { applyPalette() {}, setBars() {}, setMarkers() {}, setLines() {}, setBands() {}, setOverlays() {}, setVerticals() {}, setSubPanes() {}, setUtc() {}, setHeight() {}, destroy() {} };
const T0 = Date.parse('2026-01-01T00:00:00Z');
const trades = [
  { tradeNo: 1, instrumentId: 'BTCUSDT', entryTime: T0, side: 'BUY', exitReason: 'TP', r: 1 },
  { tradeNo: 2, instrumentId: 'BTCUSDT', entryTime: T0 + 3_600_000, side: 'SELL', exitReason: 'SL', r: -1 },
  { tradeNo: 3, instrumentId: 'BTCUSDT', entryTime: T0 + 7_200_000, side: 'SELL', exitReason: 'SL', r: -1 },
];

function setup(query: Record<string, string> = { runId: 'r1' }, narrow = false) {
  TestBed.resetTestingModule();
  const q$ = new BehaviorSubject(convertToParamMap(query));
  const charts = {
    getCandles: vi.fn().mockReturnValue(of([{ t: T0, o: 1, h: 2, l: 0.5, c: 1.5, v: 3 }])),
    getRunOverlays: vi.fn().mockReturnValue(of({ trades, windows: [] })),
    getSignalsOverlay: vi.fn().mockReturnValue(of({ signals: [], zones: [] })),
    getIndicators: vi.fn().mockReturnValue(of({ rsi: [], ma: [] })),
    getTradeOverlays: vi.fn().mockReturnValue(of({ entryTime: T0, exitTime: T0 + 3_600_000, entryPrice: 100, exitPrice: 98, sl: 101, tp: 98 })),
  };
  const runs = {
    searchRuns: vi.fn().mockReturnValue(of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, counts: null })),
    searchTrades: vi.fn().mockReturnValue(of({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0, counts: null })),
    getTrade: vi.fn((_: string, i: string, n: number) => of(toTradeDetail({ n, instrumentId: i, side: 'SELL', entryTime: '2026-01-01T00:00:00Z', exitTime: '2026-01-01T05:00:00Z', entry: 100, exit: 98, stopLoss: 101, takeProfit: 98, r: 2, exitReason: 'TP', barsHeld: 5 }))),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PRICE_CHART_ADAPTER_FACTORY, useValue: () => adapter },
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: TradeChartsApiService, useValue: charts },
      { provide: RunsApiService, useValue: runs },
      { provide: InstrumentsApiService, useValue: { searchInstruments: () => of({ items: [{ symbol: 'BTCUSDT' }], page: 0, size: 100, totalElements: 1, totalPages: 1, counts: null }) } },
      { provide: ActivatedRoute, useValue: { queryParamMap: q$.asObservable(), snapshot: { queryParamMap: q$.value }, paramMap: NEVER } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: narrow, breakpoints: {} }) } },
    ],
  });
  const f = TestBed.createComponent(ChartPage);
  f.detectChanges();
  return { f, charts, runs, el: f.nativeElement as HTMLElement, router: TestBed.inject(Router), q$ };
}

describe('ChartPage', () => {
  it('tải nến và lớp lệnh của run; chip kết quả có số: Tất cả 3, Chỉ thắng 1, Chỉ thua 2', () => {
    const { el, charts } = setup();
    expect(charts.getCandles).toHaveBeenCalledWith(expect.objectContaining({ instrumentId: 'BINANCE_UM:BTCUSDT', tf: 'H1' }));
    expect(charts.getRunOverlays).toHaveBeenCalledWith('r1', 'BINANCE_UM:BTCUSDT', expect.any(Number), expect.any(Number));
    const chips = [...el.querySelectorAll('.chips app-chip')].map((c) => c.textContent?.replace(/\s+/g, '').trim());
    expect(chips).toEqual(['Tấtcả3', 'Chỉthắng1', 'Chỉthua2']);
  });

  it('không có run → không hiện chip lọc lệnh và công tắc Lệnh backtest bị khoá', () => {
    const { el, charts } = setup({});
    expect(el.querySelector('.chips')).toBeNull();
    expect(charts.getRunOverlays).not.toHaveBeenCalled();
  });

  it('đổi khung ghi tf lên URL; đổi query tf thì tải lại nến theo khung mới', () => {
    const { f, charts, q$, router } = setup();
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    (f.componentInstance as any).setTf('H4');
    expect(nav).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { tf: 'H4' }, queryParamsHandling: 'merge' }));
    charts.getCandles.mockClear();
    q$.next(convertToParamMap({ runId: 'r1', tf: 'H4' }));
    f.detectChanges();
    expect(charts.getCandles).toHaveBeenCalledWith(expect.objectContaining({ tf: 'H4' }));
  });

  it('bấm marker lệnh mở ngăn chi tiết lệnh ngay trên màn này', () => {
    const { f, runs } = setup();
    (f.componentInstance as any).onMarker('trade:BTCUSDT:2');
    f.detectChanges();
    expect(runs.getTrade).toHaveBeenCalledWith('r1', 'BTCUSDT', 2);
    expect((f.componentInstance as any).trades.openKey()).toEqual({ instrumentId: 'BTCUSDT', tradeNo: 2 });
  });

  it('bảng lớp nằm trong ngăn kéo; mobile đặt công cụ ở thanh dưới, desktop trên thanh trên', () => {
    const narrow = setup({ runId: 'r1' }, true).el;
    expect(narrow.querySelector('aside.side')).toBeNull();
    expect(narrow.querySelector('.bottom [data-action="layers"]')?.textContent).toContain('Lớp hiển thị');
    const wide = setup({ runId: 'r1' }, false).el;
    expect(wide.querySelector('.bottom')).toBeNull();
    expect(wide.querySelector('.bar [data-action="layers"]')).not.toBeNull();
  });

  it('hiện giá đóng cửa của nến cuối', () => {
    expect(setup().el.querySelector('.bar__price')?.textContent?.trim()).toBe('1.50');
  });
});

describe('ChartPage: coin không tồn tại', () => {
  it('hiện lời hướng dẫn thay vì "Instrument not found"', () => {
    const { f, charts, el } = setup({});
    charts.getCandles.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { errorCode: 'INSTRUMENT_NOT_FOUND', errorMessage: 'Instrument not found: X' } })));
    f.debugElement.injector.get(ChartStore).setInstrument('NONE', 'M15');
    f.debugElement.injector.get(ChartStore).loadInitial();
    f.detectChanges();
    expect(el.textContent).not.toContain('Instrument not found');
    expect(el.textContent).toContain('Chưa có dữ liệu cho coin này');
    expect(el.querySelector('tb-live-candle-flag .flag')).toBeNull();
  });
});

import { buildTradesTableConfig } from './trades-tab.vm';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRICE_CHART_ADAPTER_FACTORY } from '@shared/ui/patterns/price-chart/price-chart.component';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../../../core/integrations/stomp/realtime-client';
import { RunsApiService } from '../../../../api/runs-api.service';
import { TradeChartsApiService } from '../../../../api/trade-charts-api.service';
import { toTrade } from '../../../../models/run/run.mapper';
import type { TradeDetail } from '../../../../models/run/run.model';
import { FakeRealtime } from '../../../../testing/fake-realtime';
import { TradeBotModule } from '../../../../trade-bot.module';
import { TradeDetailDrawerComponent } from '../../../../components/trade/trade-detail-drawer.component';
import { TradesTabComponent } from './trades-tab.component';

/** Dựng thẳng `TradeDetail` (BE chưa trả nhóm lệnh, nên test nhóm không đi qua mapper). */
const detail = (o: Record<string, unknown>): TradeDetail => ({ mfeR: null, maeR: null, groups: [], ...o }) as unknown as TradeDetail;


const adapter = { applyPalette() {}, setBars() {}, setMarkers() {}, setLines() {}, setBands() {}, setOverlays() {}, setVerticals() {}, setSubPanes() {}, setUtc() {}, setHeight() {}, destroy() {} };
const T0 = Date.parse('2026-01-01T00:00:00Z');
const mk = (n: number) => toTrade({ n, instrumentId: 'BTCUSDT', side: 'SELL', entryTime: '2026-01-01T00:00:00Z', exitTime: '2026-01-01T05:00:00Z', entry: 100, exit: 98, stopLoss: 101, takeProfit: 98, r: 2, exitReason: 'TP', barsHeld: 5 });

function setup(groups: unknown[] = [{ dimension: 'volRegime', bucket: 'LOW', label: 'Biến động LOW', count: 87 }], query: Record<string, string> = {}) {
  const runs = {
    searchTrades: vi.fn().mockReturnValue(of({ items: [mk(1), mk(2)], page: 0, size: 50, totalElements: 2, totalPages: 1, counts: null })),
    getTrade: vi.fn((_: string, i: string, n: number) => of(detail({ ...mk(n), instrumentId: i, groups }))),
  };
  const charts = {
    getCandles: vi.fn().mockReturnValue(of([{ t: T0, o: 1, h: 2, l: 0.5, c: 1.5 }])),
    getTradeOverlays: vi.fn().mockReturnValue(of({ entryTime: T0, exitTime: T0 + 3_600_000, entryPrice: 100, exitPrice: 98, sl: 101, tp: 98 })),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PRICE_CHART_ADAPTER_FACTORY, useValue: () => adapter },
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: RunsApiService, useValue: runs },
      { provide: TradeChartsApiService, useValue: charts },
    ],
  });
  const f = TestBed.createComponent(TradesTabComponent);
  f.componentRef.setInput('runId', 'r1');
  f.componentRef.setInput('query', (k: string) => query[k] ?? null);
  f.componentRef.setInput('totalTrades', 312);
  const queries: Record<string, string | null>[] = [];
  f.componentInstance.queryChange.subscribe((q) => queries.push(q));
  f.detectChanges();
  return { f, runs, charts, queries, el: f.nativeElement as HTMLElement };
}
const overlay = () => document.body.querySelector('.app-drawer__panel') as HTMLElement | null;

describe('TradesTabComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('tải theo bộ lọc URL, hiện chip và "2 / 312"', () => {
    const { el, runs } = setup([], { instrument: 'BTCUSDT', minR: '0.5' });
    expect(runs.searchTrades).toHaveBeenCalledWith('r1', expect.objectContaining({ instrument: 'BTCUSDT', minR: 0.5 }));
    expect(el.textContent).toContain('instrument: BTCUSDT');
    expect(el.textContent).toContain('R ≥ 0.5');
    expect(el.textContent).toContain('2 / 312');
  });

  it('bỏ chip → tải lại không có khoá đó và ghi URL', () => {
    const { f, el, runs, queries } = setup([], { instrument: 'BTCUSDT', minR: '0.5' });
    const chip = [...el.querySelectorAll('app-chip')].find((c) => c.textContent?.includes('R ≥'))!;
    (chip.querySelector('button[aria-label], .chip__remove, button:last-of-type') as HTMLButtonElement).click();
    f.detectChanges();
    expect(runs.searchTrades).toHaveBeenLastCalledWith('r1', expect.not.objectContaining({ minR: expect.anything() }));
    expect(queries.at(-1)?.['minR']).toBeNull();
    expect(queries.at(-1)?.['instrument']).toBe('BTCUSDT');
  });

  it('mở lệnh theo ?trade= và vẽ chart; Comment phát neo TRADE rồi đóng ngăn', () => {
    const { f, charts } = setup([], { trade: 'BTCUSDT:2' });
    f.detectChanges();
    expect(charts.getTradeOverlays).toHaveBeenCalledWith('r1', 'BTCUSDT', 2);
    const anchors: unknown[] = [];
    f.componentInstance.comment.subscribe((a) => anchors.push(a));
    (f.componentInstance as any).commentTrade();
    expect(anchors).toEqual([{ type: 'TRADE', ref: { instrumentId: 'BTCUSDT', tradeNo: 2 } }]);
    expect((f.componentInstance as any).store.openKey()).toBeNull();
  });

  it('chip nhóm trong ngăn: đóng ngăn và chuyển sang nhóm ở tab phân tích lệnh thua', () => {
    const { f, queries } = setup(undefined, { trade: 'BTCUSDT:1' });
    f.detectChanges();
    const groups: unknown[] = [];
    f.componentInstance.viewGroup.subscribe((g) => groups.push(g));
    (f.componentInstance as any).filterByGroup({ dimension: 'volRegime', bucket: 'LOW', label: 'LOW', count: null });
    expect(groups).toEqual([{ dimension: 'volRegime', bucket: 'LOW' }]);
    expect(queries.at(-1)).toMatchObject({ trade: null });
  });
});

describe('TradeDetailDrawerComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function drawer(groups: unknown[], over: Partial<{ hasPrev: boolean; hasNext: boolean }> = {}) {
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [
        provideRouter([]),
        { provide: PRICE_CHART_ADAPTER_FACTORY, useValue: () => adapter },
        { provide: PermissionService, useValue: { has: () => true } },
        { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      ],
    });
    const f = TestBed.createComponent(TradeDetailDrawerComponent);
    f.componentRef.setInput('open', true);
    f.componentRef.setInput('trade', detail({ ...mk(1), mfeR: 1, maeR: -0.5, groups }));
    f.componentRef.setInput('chart', { bars: [], markers: [], lines: [], bands: [] });
    f.componentRef.setInput('hasPrev', over.hasPrev ?? true);
    f.componentRef.setInput('hasNext', over.hasNext ?? true);
    f.detectChanges();
    return f;
  }

  it('không có nhóm → ẩn khối nhóm; có nhóm → hiện chip và bấm phát sự kiện', () => {
    const f = drawer([]);
    expect(overlay()?.querySelector('.groups')).toBeNull();
    TestBed.resetTestingModule();
    const g = drawer([{ dimension: 'volRegime', bucket: 'LOW', label: 'Biến động LOW', count: 87 }]);
    const fired = vi.fn();
    g.componentInstance.groupClick.subscribe(fired);
    (overlay()!.querySelector('.groups app-chip') as HTMLElement).querySelector('button, [role=button], a')!.dispatchEvent(new Event('click', { bubbles: true }));
    expect(fired).toHaveBeenCalled();
    void f;
  });

  it('←/→ gọi prev/next; bị khoá ở đầu/cuối; không bắt phím khi đang gõ', () => {
    const f = drawer([]);
    const prev = vi.fn();
    const next = vi.fn();
    f.componentInstance.prev.subscribe(prev);
    f.componentInstance.next.subscribe(next);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(prev).toHaveBeenCalledTimes(1);
    const ta = document.createElement('textarea');
    document.body.appendChild(ta);
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(next).toHaveBeenCalledTimes(1);
    f.componentRef.setInput('hasNext', false);
    f.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(next).toHaveBeenCalledTimes(1);
    ta.remove();
  });

  it('Esc đóng ngăn (phát closed)', () => {
    const f = drawer([]);
    const closed = vi.fn();
    f.componentInstance.closed.subscribe(closed);
    overlay()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toHaveBeenCalled();
  });

  it('giá vào, giá ra, SL, TP làm gọn tối đa 4 chữ số thập phân', () => {
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [provideRouter([]), { provide: PRICE_CHART_ADAPTER_FACTORY, useValue: () => adapter }, { provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }],
    });
    const f = TestBed.createComponent(TradeDetailDrawerComponent);
    f.componentRef.setInput('open', true);
    f.componentRef.setInput('trade', detail({ ...mk(1), entryPrice: 101.12345678901234, exitPrice: 99.98765432109876, sl: 98.00000000000001, tp: 110.55555555555556, mfeR: 1, maeR: -0.5, groups: [] }));
    f.componentRef.setInput('chart', { bars: [], markers: [], lines: [], bands: [] });
    f.detectChanges();
    const text = overlay()!.textContent ?? '';
    expect(text).toContain('101.1235');
    expect(text).toContain('99.9877');
    expect(text).toContain('110.5556');
    expect(text).not.toMatch(/\d\.\d{5,}/);
  });
});

describe('buildTradesTableConfig: coin và thời gian', () => {
  const col = (key: string) => buildTradesTableConfig().columns.find((c) => c.key === key)!;
  const trade = { ...mk(1), instrumentId: 'BINANCE_UM:ETHUSDT', entryAt: '2026-12-23T07:05:00Z' };
  it('cột Coin chỉ hiện mã, thời gian vào lệnh có năm', () => {
    expect(col('instrumentId').value!(trade)).toBe('ETHUSDT');
    expect(col('entryAt').value!(trade)).toBe('2026-12-23 07:05');
  });
});

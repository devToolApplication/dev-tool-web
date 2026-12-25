import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { SignalsApiService } from '../../api/signals-api.service';
import { TradeChartsApiService } from '../../api/trade-charts-api.service';
import { toSignal } from '../../models/signal/signal.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { SignalsPage } from './signals.page';

const raw = (id: string, status = 'PENDING_ENTRY') => ({ id, time: '2026-01-01T00:00:00Z', setupCode: 'S1', version: 1, instrumentId: 'BTCUSDT', side: 'SELL', status, plan: { entry: 100, sl: 101, tp: 97 }, price: 100, r: null, closedAt: null });
const pg = (items: unknown[]) => of({ items: items.map((i) => toSignal(i as never)), page: 0, size: 20, totalElements: items.length, totalPages: 1, counts: null });

function setup(fallback = false) {
  TestBed.resetTestingModule();
  const rt = new FakeRealtime();
  rt.fallback.set(fallback);
  const api = {
    searchSignals: vi.fn((criteria: { status?: string }) => pg(criteria.status === 'PENDING_ENTRY,ENTERED' ? [raw('a'), raw('b', 'ENTERED')] : [raw('a'), raw('b', 'TP')])),
    getLiveSummary: vi.fn().mockReturnValue(of([{ setupCode: 'S1', version: 1, liveWinRatePct: 30, oosWinRatePct: 50, liveAvgR: -0.1, oosAvgR: 0.2, signals: 8, totalR: -1 }])),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: TRADE_BOT_REALTIME, useValue: rt },
      { provide: SignalsApiService, useValue: api },
      { provide: TradeChartsApiService, useValue: { getCandles: () => of([]) } },
      { provide: ActivatedRoute, useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({})).asObservable(), snapshot: { queryParamMap: convertToParamMap({}) } } },
    ],
  });
  const f = TestBed.createComponent(SignalsPage);
  f.detectChanges();
  return { f, rt, api, el: f.nativeElement as HTMLElement };
}

describe('SignalsPage', () => {
  it('hiện 3 khối: so sánh thực tế/ngoài mẫu, đang mở, lịch sử', () => {
    const { el } = setup();
    expect(el.querySelector('tb-live-vs-backtest')).not.toBeNull();
    expect(el.querySelector('tb-open-signals')?.textContent).toContain('1');
    expect(el.querySelector('tb-signal-history')).not.toBeNull();
    expect(el.querySelector('tb-live-warnings app-alert')).not.toBeNull();
    expect(el.querySelector('app-quick-filters')).not.toBeNull();
    expect(el.querySelectorAll('tb-open-signals app-stat-strip .stat')).toHaveLength(2);
    expect(el.querySelector('tb-open-signals')?.textContent).toContain('Đang mở');
    expect(el.querySelector('tb-open-signals')?.textContent).toContain('Chờ vào lệnh');
  });

  it('chọn status giữ cách merge query param hiện có', () => {
    const { f } = setup();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    (f.componentInstance as unknown as { setFilter(key: 'status', value: string): void }).setFilter('status', 'TP');
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { status: 'TP', page: null }, queryParamsHandling: 'merge' }));
  });

  it('setup kém hơn ngoài mẫu có chữ cảnh báo, không chỉ màu', () => {
    const { el } = setup();
    expect(el.querySelector('tb-live-vs-backtest')?.textContent).toContain('Kém hơn ngoài mẫu');
  });

  it('không có banner dự phòng khi realtime ổn; có khi fallback', () => {
    expect(setup(false).el.querySelector('tb-signals-fallback-banner')).toBeNull();
    const { el } = setup(true);
    expect(el.querySelector('tb-signals-fallback-banner app-alert')).not.toBeNull();
  });
});

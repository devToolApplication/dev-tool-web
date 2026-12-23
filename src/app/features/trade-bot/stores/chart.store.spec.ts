import { throwError } from 'rxjs';
import { ToastService } from '@core/notifications/toast.service';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import type { CandleDto } from '../api/trade-charts-api.service';
import { CHART_CACHE_PAIRS, CHART_MAX_BARS, CHART_TF_MS, LIVE_STALE_MS } from '../models/chart/chart.model';
import { FakeRealtime } from '../testing/fake-realtime';
import { ChartStore } from './chart.store';

const H = CHART_TF_MS.H1;
const candle = (t: number, c = 100): CandleDto => ({ t, o: c, h: c + 1, l: c - 1, c, v: 1 });

describe('ChartStore', () => {
  let rt: FakeRealtime;
  let getCandles: ReturnType<typeof vi.fn>;
  const make = (): ChartStore => {
    TestBed.configureTestingModule({
      providers: [
        ChartStore,
        { provide: TRADE_BOT_REALTIME, useValue: rt },
        { provide: TradeChartsApiService, useValue: { getCandles, getRunOverlays: () => of({ trades: [], windows: [] }), getSignalsOverlay: () => of({ signals: [], zones: [] }), getIndicators: () => of({ rsi: [], ma: [] }) } },
      ],
    });
    return TestBed.inject(ChartStore);
  };

  beforeEach(() => {
    rt = new FakeRealtime();
    getCandles = vi.fn((q: { from: number; to: number }) => of([candle(q.to - H), candle(q.to)]));
  });
  afterEach(() => vi.useRealTimers());

  it('loadMoreBefore tải đúng đoạn 5000 nến kế trước nến đầu', () => {
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    getCandles.mockClear();
    getCandles.mockReturnValue(of([candle(1_000_000)]));
    s.loadMoreBefore();
    expect(getCandles).toHaveBeenCalledTimes(1);
    const first = getCandles.mock.calls[0][0] as { from: number; to: number };
    expect(first.to - first.from).toBe(CHART_MAX_BARS * H - H);
  });

  it('cùng một đoạn đã yêu cầu thì không gọi lại', () => {
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    getCandles.mockClear();
    getCandles.mockReturnValue(of([]));
    s.loadMoreBefore();
    s.loadMoreBefore();
    expect(getCandles).toHaveBeenCalledTimes(1);
  });

  it('API trả rỗng → reachedStart true và lần sau không gọi', () => {
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    getCandles.mockClear();
    getCandles.mockReturnValue(of([]));
    s.loadMoreBefore();
    expect(s.reachedStart()).toBe(true);
    s.loadMoreBefore();
    expect(getCandles).toHaveBeenCalledTimes(1);
  });

  it('cache quá 20 cặp → cặp cũ nhất bị bỏ', () => {
    const s = make();
    for (let i = 0; i < CHART_CACHE_PAIRS + 1; i++) {
      s.setInstrument(`C${i}`, 'H1');
      s.loadInitial();
    }
    expect(s.cachedPairs()).toHaveLength(CHART_CACHE_PAIRS);
    expect(s.cachedPairs()).not.toContain('C0|H1');
    expect(s.cachedPairs()).toContain('C20|H1');
  });

  it('quay lại cặp đã cache không gọi API', () => {
    const s = make();
    s.setInstrument('A', 'H1');
    s.loadInitial();
    s.setInstrument('B', 'H1');
    s.loadInitial();
    getCandles.mockClear();
    s.setInstrument('A', 'H1');
    s.loadInitial();
    expect(getCandles).not.toHaveBeenCalled();
    expect(s.bars().length).toBe(2);
  });

  it('live: cùng time thay thanh cuối, khác time thêm thanh; đánh dấu live', () => {
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    const last = s.bars()[s.bars().length - 1];
    s.watchLive();
    rt.emit('/topic/candles.live.BTCUSDT', candle(last.time * 1000, 222));
    expect(s.bars()).toHaveLength(2);
    expect(s.bars()[1]).toMatchObject({ close: 222, live: true });
    rt.emit('/topic/candles.live.BTCUSDT', candle(last.time * 1000 + H, 230));
    expect(s.bars()).toHaveLength(3);
    expect(s.bars()[1].live).toBe(false);
    expect(s.bars()[2]).toMatchObject({ close: 230, live: true });
  });

  it('live: 15 giây không có cập nhật → isLiveStale; có cập nhật thì hết chậm', () => {
    vi.useFakeTimers();
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    s.watchLive();
    expect(s.isLiveStale()).toBe(false);
    vi.advanceTimersByTime(LIVE_STALE_MS + 10);
    expect(s.isLiveStale()).toBe(true);
    rt.emit('/topic/candles.live.BTCUSDT', candle(s.bars()[1].time * 1000, 101));
    expect(s.isLiveStale()).toBe(false);
  });

  it('instrument OANDA không có live stream → watchLive không bật cờ và không đăng ký topic', () => {
    const s = make();
    s.setInstrument('OANDA:EUR_USD', 'H1');
    s.watchLive();
    expect(s.liveOn()).toBe(false);
    rt.emit('/topic/candles.live.OANDA:EUR_USD', candle(0, 1));
    expect(s.isLiveStale()).toBe(false);
  });

  it('đổi coin → huỷ đăng ký topic cũ (cập nhật cũ không còn đổi bars)', () => {
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    s.watchLive();
    s.setInstrument('ETHUSDT', 'H1');
    s.loadInitial();
    const before = s.bars();
    rt.emit('/topic/candles.live.BTCUSDT', candle(before[1].time * 1000, 999));
    expect(s.bars()).toBe(before);
    expect(s.liveOn()).toBe(false);
  });

  it('khoảng nhìn > 5000 nến → gợi ý khung cao hơn, không tự tải', () => {
    const s = make();
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    getCandles.mockClear();
    s.setVisible({ from: 0, to: (CHART_MAX_BARS + 10) * (H / 1000) });
    expect(s.suggestHigherTf()).toBe('H4');
    s.setVisible({ from: 0, to: 100 * (H / 1000) });
    expect(s.suggestHigherTf()).toBeNull();
    expect(getCandles).not.toHaveBeenCalled();
  });

  it('tải thêm nến cũ lỗi → toast, không thay biểu đồ bằng ô lỗi', () => {
    const s = make();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error').mockImplementation(() => undefined);
    s.setInstrument('BTCUSDT', 'H1');
    s.loadInitial();
    getCandles.mockReturnValue(throwError(() => new Error('x')));
    s.loadMoreBefore();
    expect(toast).toHaveBeenCalledWith('tradeBot.chart.loadFailed');
    expect(s.error()).toBeNull();
  });
});

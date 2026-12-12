import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { TradeChartsApiService } from './trade-charts-api.service';

const base = environment.apiUrl.tradeBotUrl;

describe('TradeChartsApiService', () => {
  const q = { instrumentId: 'BTCUSDT', tf: 'H1', from: 0, to: 3_600_000 };

  it('getCandles: GET /charts/candles, from/to dạng ISO, map {openTime,...} → {t,o,h,l,c,v}', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TradeChartsApiService).getCandles(q));
    const req = http.expectOne((r) => r.url === `${base}/charts/candles`);
    expect(req.request.params.get('instrumentId')).toBe('BTCUSDT');
    expect(req.request.params.get('tf')).toBe('H1');
    expect(req.request.params.get('from')).toBe('1970-01-01T00:00:00.000Z');
    expect(req.request.params.get('to')).toBe('1970-01-01T01:00:00.000Z');
    req.flush(envelope([{ openTime: '1970-01-01T00:00:00Z', open: 1, high: 3, low: 0.5, close: 2, volume: 9, incomplete: false }]));
    expect(await p).toEqual([{ t: 0, o: 1, h: 3, l: 0.5, c: 2, v: 9 }]);
  });

  it('getIndicators: GET /charts/indicators kèm specs, tách RSI và MA', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TradeChartsApiService).getIndicators(q));
    const req = http.expectOne((r) => r.url === `${base}/charts/indicators`);
    expect(req.request.params.get('specs')).toBe('rsi:14,sma:50');
    req.flush(
      envelope([
        { spec: 'rsi:14', points: [{ barTime: '1970-01-01T00:00:00Z', value: 55, facts: {} }, { barTime: '1970-01-01T01:00:00Z', value: null, facts: {} }] },
        { spec: 'sma:50', points: [{ barTime: '1970-01-01T01:00:00Z', value: 101.5, facts: {} }] },
      ]),
    );
    expect(await p).toEqual({ rsi: [{ t: 0, v: 55 }], ma: [{ t: 3_600_000, v: 101.5 }] });
  });

  it('getTradeOverlays: path có runId, instrumentId, tradeNo; đổi ISO sang mili-giây', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TradeChartsApiService).getTradeOverlays('r1', 'BTC', 7));
    http.expectOne(`${base}/runs/r1/trades/BTC/7/overlays`).flush(
      envelope({ entryTime: '1970-01-01T00:00:01Z', exitTime: '1970-01-01T00:00:02Z', entryPrice: 100, exitPrice: 90, sl: 105, tp: null, zoneTop: 104.5, zoneBottom: null }),
    );
    expect(await p).toEqual({ entryTime: 1000, exitTime: 2000, entryPrice: 100, exitPrice: 90, sl: 105, tp: null, zoneTop: 104.5, zoneBottom: null });
  });

  it('getRunOverlays: GET /charts/overlays, map trades và cửa sổ test', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TradeChartsApiService).getRunOverlays('r1', 'BTC', 0, 3_600_000));
    const req = http.expectOne((r) => r.url === `${base}/charts/overlays`);
    expect(req.request.params.get('runId')).toBe('r1');
    expect(req.request.params.get('instrumentId')).toBe('BTC');
    req.flush(
      envelope({
        trades: [{ tradeNo: 3, window: 1, instrumentId: 'BTC', side: 'SELL', entryTime: '1970-01-01T01:00:00Z', exitReason: 'SL', r: -1 }],
        windows: [{ index: 1, testFrom: '1970-01-01T00:00:00Z', testToExclusive: '1970-01-01T02:00:00Z' }],
      }),
    );
    expect(await p).toEqual({
      trades: [{ tradeNo: 3, instrumentId: 'BTC', entryTime: 3_600_000, side: 'SELL', exitReason: 'SL', r: -1 }],
      windows: [{ index: 1, trainFrom: 0, trainTo: 0, testFrom: 0, testTo: 7_200_000 }],
    });
  });

  it('getSignalsOverlay: GET /charts/signals, map danh sách tín hiệu', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TradeChartsApiService).getSignalsOverlay({ instrumentId: 'BTC', from: 0, to: 1 }));
    http.expectOne((r) => r.url === `${base}/charts/signals`).flush(envelope([{ id: 's1', setupCode: 'X', barTime: '1970-01-01T01:00:00Z', side: 'BUY' }]));
    expect(await p).toEqual({ signals: [{ id: 's1', time: 3_600_000, side: 'BUY', setupCode: 'X' }], zones: [] });
  });
});

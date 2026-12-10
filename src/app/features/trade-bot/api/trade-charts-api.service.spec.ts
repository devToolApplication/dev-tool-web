import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { TradeChartsApiService } from './trade-charts-api.service';

const base = environment.apiUrl.tradeBotUrl;

describe('TradeChartsApiService', () => {
  it('getCandles và getIndicators gửi instrumentId, tf, from, to', () => {
    const http = setupHttp();
    const api = TestBed.inject(TradeChartsApiService);
    const q = { instrumentId: 'BTCUSDT', tf: 'H1', from: 1, to: 2 };
    api.getCandles(q).subscribe();
    api.getIndicators(q).subscribe();
    for (const path of ['candles', 'indicators']) {
      const req = http.expectOne((r) => r.url === `${base}/${path}`);
      expect(req.request.params.get('instrumentId')).toBe('BTCUSDT');
      expect(req.request.params.get('tf')).toBe('H1');
      expect(req.request.params.get('from')).toBe('1');
      req.flush(envelope([]));
    }
  });

  it('getTradeOverlays: path có runId, instrumentId, tradeNo', () => {
    const http = setupHttp();
    TestBed.inject(TradeChartsApiService).getTradeOverlays('r1', 'BTC', 7).subscribe();
    http.expectOne(`${base}/runs/r1/trades/BTC/7/overlays`).flush(envelope({}));
  });

  it('getRunOverlays: instrumentId đi qua query', () => {
    const http = setupHttp();
    TestBed.inject(TradeChartsApiService).getRunOverlays('r1', 'BTC').subscribe();
    const req = http.expectOne((r) => r.url === `${base}/runs/r1/chart-overlays`);
    expect(req.request.params.get('instrumentId')).toBe('BTC');
    req.flush(envelope({}));
  });

  it('getSignalsOverlay: GET /signals/overlay', () => {
    const http = setupHttp();
    TestBed.inject(TradeChartsApiService).getSignalsOverlay({ instrumentId: 'BTC', from: 1, to: 2 }).subscribe();
    http.expectOne((r) => r.url === `${base}/signals/overlay`).flush(envelope({ signals: [], zones: [] }));
  });
});

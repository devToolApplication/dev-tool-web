import { Injectable } from '@angular/core';
import type { MockHandler, MockRequest, MockResult } from './mock-handler';
import { page } from './mock-db';
import * as fx from './fixtures';

type Rec = Record<string, any>;

const COINS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT', 'LTCUSDT', 'ATOMUSDT'];

function seedInstruments(): Rec[] {
  return COINS.map((symbol, i) => {
    const backfilling = i === 9;
    const error = i === 10;
    const stale = i === 7;
    return {
      id: symbol, symbol, exchange: 'Binance Futures', active: i !== 11,
      syncState: error ? 'ERROR' : backfilling ? 'BACKFILLING' : stale ? 'STALE' : 'OK',
      monthsDone: backfilling ? 14 : 30, monthsTotal: 30,
      lastClosedCandleAt: Math.floor((Date.now() - (stale ? 95 : 3) * 60_000) / 900_000) * 900_000,
      lagMinutes: stale ? 95 : 0, feePct: 0.04, slippagePct: i % 3 === 0 ? 0.02 : 0.03, tags: i < 2 ? ['major'] : ['alt'],
      stale, lastError: error ? 'Binance 429: rate limit khi tải nến M15' : null, gapsConfirmed: i === 3 ? ['2025-03-14'] : [],
    };
  });
}

/** Mock đợt 2 (P5): đăng ký riêng qua `TRADE_BOT_MOCK_HANDLERS`, đúng hợp đồng `chart/signal/rule/marketdata`. */
@Injectable({ providedIn: 'root' })
export class MockDbP5 {
  private readonly instruments: Rec[] = seedInstruments();

  handlers(): MockHandler[] {
    const ok = (data: unknown): MockResult => ({ status: 200, data });
    const err = (status: number, errorCode: string, errorMessage: string): MockResult => ({ status, errorCode, errorMessage });
    const stats = (): Rec => ({
      active: this.instruments.filter((i) => i['active']).length,
      total: this.instruments.length,
      backfilling: this.instruments.filter((i) => i['syncState'] === 'BACKFILLING').length,
      stale: this.instruments.filter((i) => i['stale']).length,
      errors: this.instruments.filter((i) => i['syncState'] === 'ERROR').length,
    });
    const find = (r: MockRequest): Rec | undefined => this.instruments.find((i) => i['id'] === r.params['id']);
    return [
      {
        method: 'GET',
        pattern: '/runs/:id/chart-overlays',
        handle: (r) => {
          const instrumentId = r.query.get('instrumentId') ?? 'BTCUSDT';
          const rnd = fx.seeded(instrumentId.length * 31 + r.params['id'].length);
          const start = Math.floor((Date.now() - 26 * 86_400_000) / 3_600_000) * 3_600_000;
          const trades = Array.from({ length: 38 }, (_, i) => {
            const rr = Math.round((rnd() * 4 - 1.6) * 100) / 100;
            return {
              tradeNo: i + 1, instrumentId, entryTime: start + i * 16 * 3_600_000 + Math.floor(rnd() * 6) * 3_600_000,
              side: rnd() > 0.5 ? 'BUY' : 'SELL', exitReason: rr > 0 ? 'TP' : rnd() > 0.25 ? 'SL' : 'TIMEOUT', r: rr,
            };
          });
          const windows = Array.from({ length: 4 }, (_, k) => {
            const trainFrom = start + k * 6.5 * 86_400_000;
            return { index: k + 1, trainFrom, trainTo: trainFrom + 4.5 * 86_400_000, testFrom: trainFrom + 4.5 * 86_400_000, testTo: trainFrom + 6.5 * 86_400_000 };
          });
          return ok({ trades, windows });
        },
      },
      {
        method: 'GET',
        pattern: '/indicators',
        handle: (r) => {
          const from = Number(r.query.get('from'));
          const to = Number(r.query.get('to'));
          const step = Math.max(3_600_000, Math.floor((to - from) / 300));
          const ma: Rec[] = [];
          const rsi: Rec[] = [];
          for (let t = Math.ceil(from / step) * step; t <= to; t += step) {
            ma.push({ t, v: Math.round((100 + Math.sin(t / (step * 20)) * 4) * 100) / 100 });
            rsi.push({ t, v: Math.round((50 + Math.sin(t / (step * 8)) * 25) * 10) / 10 });
          }
          return ok({ ma, rsi });
        },
      },
      {
        method: 'GET',
        pattern: '/signals/overlay',
        handle: (r) => {
          const from = Number(r.query.get('from'));
          const to = Number(r.query.get('to'));
          const mid = Math.floor((from + to) / 2);
          return ok({
            signals: [{ id: 'sg_1', time: mid, side: 'SELL', setupCode: 'SELL_RES_REJECT' }, { id: 'sg_2', time: mid + 36 * 3_600_000, side: 'BUY', setupCode: 'BRK_RETEST' }],
            zones: [{ id: 'zone_1', from: mid - 60 * 3_600_000, to: mid + 60 * 3_600_000, top: 102, bottom: 99.5 }],
          });
        },
      },
      {
        method: 'GET',
        pattern: '/instruments/stats',
        handle: () => ok(stats()),
      },
      {
        method: 'GET',
        pattern: '/instruments',
        handle: (r) => {
          let list = [...this.instruments];
          const q = r.query.get('q')?.toUpperCase();
          if (q) list = list.filter((i) => i['symbol'].includes(q));
          const sync = r.query.get('syncState');
          if (sync) list = list.filter((i) => i['syncState'] === sync);
          const active = r.query.get('active');
          if (active) list = list.filter((i) => String(i['active']) === active);
          return page(list, r.query);
        },
      },
      {
        method: 'POST',
        pattern: '/instruments',
        handle: (r) => {
          const symbol = String((r.body as Rec)?.['symbol'] ?? '').trim().toUpperCase();
          if (!/^[A-Z0-9]{5,15}$/.test(symbol) || symbol.startsWith('FAKE') || symbol.startsWith('XXX')) return err(404, 'SYMBOL_NOT_FOUND', `Binance không có cặp ${symbol || '(trống)'}`);
          if (this.instruments.some((i) => i['symbol'] === symbol)) return err(409, 'INSTRUMENT_EXISTS', `${symbol} đã có trong danh sách`);
          const row: Rec = { id: symbol, symbol, exchange: 'Binance Futures', active: false, syncState: 'BACKFILLING', monthsDone: 0, monthsTotal: 30, lastClosedCandleAt: null, lagMinutes: null, feePct: 0.04, slippagePct: 0.03, tags: [], stale: false, lastError: null, gapsConfirmed: [] };
          this.instruments.push(row);
          return ok(row);
        },
      },
      {
        method: 'PATCH',
        pattern: '/instruments/:id/active',
        handle: (r) => {
          const row = find(r);
          if (!row) return err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy coin');
          if (r.query.get('fail') === '1' || row['symbol'] === 'DOGEUSDT') return err(500, 'TRADE_BOT_INTERNAL', 'Không đổi được trạng thái coin, thử lại sau');
          row['active'] = Boolean((r.body as Rec)?.['active']);
          return ok(row);
        },
      },
      {
        method: 'PUT',
        pattern: '/instruments/:id/fees',
        handle: (r) => {
          const row = find(r);
          if (!row) return err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy coin');
          Object.assign(row, r.body as Rec);
          return ok(row);
        },
      },
      {
        method: 'POST',
        pattern: '/instruments/:id/resync',
        handle: (r) => {
          const row = find(r);
          if (!row) return err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy coin');
          row['syncState'] = 'BACKFILLING';
          row['monthsDone'] = 0;
          row['lastError'] = null;
          return ok(row);
        },
      },
    ];
  }
}

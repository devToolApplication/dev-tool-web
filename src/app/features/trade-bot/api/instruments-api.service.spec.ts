import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { InstrumentsApiService } from './instruments-api.service';
import { toInstrument } from '../models/instrument/instrument.mapper';

const base = `${environment.apiUrl.tradeBotUrl}/instruments`;
const admin = `${environment.apiUrl.tradeBotAdminUrl}/instruments`;
const NOW = Date.parse('2026-12-11T12:00:00Z');

/** `InstrumentResponse` thật của trade-bot-mcrs. */
const beInstrument = (over: Record<string, unknown> = {}) => ({
  id: 'BINANCE_UM:BTCUSDT',
  source: 'BINANCE_UM',
  symbol: 'BTCUSDT',
  assetClass: 'CRYPTO',
  contract: 'PERPETUAL',
  active: true,
  exchange: { status: 'TRADING', tickSize: 0.1, stepSize: 0.001 },
  costs: { feeBps: 4, slippageBps: 3 },
  allowShort: true,
  syncState: { status: 'READY', lastClosedOpenTime: '2026-12-11T11:40:00Z', backfill: { monthsTotal: 30, monthsDone: 30, phase: 'DONE', attempts: 0 }, lastError: null },
  tags: ['major'],
  ...over,
});

const pageOf = (items: unknown[]) => envelope({ data: items, metadata: { totalElements: items.length, totalPages: 1, size: 10, currentPage: 0 } });

describe('toInstrument', () => {
  it('đổi bps sang %, tính độ trễ và trạng thái từ InstrumentResponse', () => {
    const i = toInstrument(beInstrument(), NOW);
    expect(i).toMatchObject({ id: 'BINANCE_UM:BTCUSDT', symbol: 'BTCUSDT', feePct: 0.04, slippagePct: 0.03, syncState: 'OK', stale: false, lagMinutes: 5, monthsDone: 30, tags: ['major'] });
  });

  it('READY nhưng nến đóng đã cũ hơn 15 phút là STALE', () => {
    const i = toInstrument(beInstrument({ syncState: { status: 'READY', lastClosedOpenTime: '2026-12-11T09:00:00Z' } }), NOW);
    expect(i.syncState).toBe('STALE');
    expect(i.stale).toBe(true);
  });

  it('NEW/BACKFILLING là BACKFILLING; ERROR và DELISTED là ERROR; thiếu dữ liệu không ném lỗi', () => {
    expect(toInstrument(beInstrument({ active: true, syncState: { status: 'NEW' } }), NOW).syncState).toBe('BACKFILLING');
    expect(toInstrument(beInstrument({ active: false, syncState: { status: 'NEW' } }), NOW).syncState).toBe('PENDING');
    expect(toInstrument(beInstrument({ syncState: { status: 'DELISTED', lastError: 'x' } }), NOW)).toMatchObject({ syncState: 'ERROR', lastError: 'x' });
    expect(toInstrument({}, NOW)).toMatchObject({ id: '', feePct: 0, lastClosedCandleAt: null, lagMinutes: null });
  });
});

describe('InstrumentsApiService', () => {
  it('searchInstruments: GET /instruments, đổi syncState sang status của BE, lọc q trên trang', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).searchInstruments({ q: 'eth', syncState: 'OK', active: true, page: 0, size: 10 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('READY');
    expect(req.request.params.get('active')).toBe('true');
    expect(req.request.params.has('q')).toBe(false);
    req.flush(pageOf([beInstrument(), beInstrument({ id: 'BINANCE_UM:ETHUSDT', symbol: 'ETHUSDT' })]));
    expect((await p).items.map((i) => i.symbol)).toEqual(['ETHUSDT']);
  });

  it('getStats: đếm từ GET /instruments?size=100 (BE không có /stats)', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).getStats());
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('size')).toBe('100');
    const fresh = { status: 'READY', lastClosedOpenTime: new Date().toISOString() };
    req.flush(pageOf([beInstrument({ syncState: fresh }), beInstrument({ active: false, syncState: { status: 'ERROR' } })]));
    expect(await p).toEqual({ active: 1, total: 2, backfilling: 0, stale: 0, errors: 1 });
  });

  it('lọc "Chưa tải": BE chỉ có status NEW nên bỏ coin mới đang bật (đang chờ tải)', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).searchInstruments({ syncState: 'PENDING', page: 0, size: 10 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('status')).toBe('NEW');
    req.flush(pageOf([beInstrument({ active: false, syncState: { status: 'NEW' } }), beInstrument({ id: 'BINANCE_UM:ETHUSDT', symbol: 'ETHUSDT', active: true, syncState: { status: 'NEW' } })]));
    expect((await p).items.map((i) => i.symbol)).toEqual(['BTCUSDT']);
  });

  it('searchSymbols: GET /admin/instruments/symbols với source, q, limit và trả mảng mã', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).searchSymbols('SOL', 20, 'BINANCE_UM'));
    const req = http.expectOne((r) => r.url === `${admin}/symbols`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('source')).toBe('BINANCE_UM');
    expect(req.request.params.get('q')).toBe('SOL');
    expect(req.request.params.get('limit')).toBe('20');
    req.flush(envelope([{ symbol: 'SOLUSDT' }, { symbol: 'SOLBUSD' }]));
    expect(await p).toEqual(['SOLUSDT', 'SOLBUSD']);
  });

  it('searchSymbols: gửi source OANDA khi chọn nguồn OANDA', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).searchSymbols('EUR', 50, 'OANDA').subscribe();
    const req = http.expectOne((r) => r.url === `${admin}/symbols`);
    expect(req.request.params.get('source')).toBe('OANDA');
    expect(req.request.params.get('q')).toBe('EUR');
    req.flush(envelope([{ symbol: 'EUR_USD' }]));
  });

  it('searchSymbols: bỏ q rỗng và dùng limit mặc định 50', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).searchSymbols('  ').subscribe();
    const req = http.expectOne((r) => r.url === `${admin}/symbols`);
    expect(req.request.params.has('q')).toBe(false);
    expect(req.request.params.get('limit')).toBe('50');
    req.flush(envelope([]));
  });

  it('listSymbols: mã ngắn của các coin hiện có từ GET /instruments?size=100', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).listSymbols());
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('size')).toBe('100');
    req.flush(pageOf([beInstrument(), beInstrument({ id: 'BINANCE_UM:ETHUSDT', symbol: 'ETHUSDT' })]));
    expect(await p).toEqual(['BTCUSDT', 'ETHUSDT']);
  });

  it('listChoices: id đầy đủ (BE cần) làm value, symbol làm nhãn', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).listChoices());
    http.expectOne((r) => r.url === base).flush(pageOf([beInstrument(), beInstrument({ id: 'OANDA:EUR_USD', symbol: 'EUR_USD' })]));
    expect(await p).toEqual([{ value: 'BINANCE_UM:BTCUSDT', label: 'BTCUSDT' }, { value: 'OANDA:EUR_USD', label: 'EUR_USD' }]);
  });

  it('addInstrument: POST /admin/instruments với source, symbol, active=false', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).addInstrument('ETHUSDT').subscribe();
    const req = http.expectOne(admin);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ source: 'BINANCE_UM', symbol: 'ETHUSDT', active: false });
    req.flush(envelope(beInstrument()));
  });

  it('addInstrument: gửi source đã chọn (OANDA)', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).addInstrument('EUR_USD', 'OANDA').subscribe();
    const req = http.expectOne(admin);
    expect(req.request.body).toEqual({ source: 'OANDA', symbol: 'EUR_USD', active: false });
    req.flush(envelope(beInstrument()));
  });

  it('setActive: PATCH /admin/instruments/{id}, mã hoá id', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).setActive('A/B', true).subscribe();
    const req = http.expectOne(`${admin}/A%2FB`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: true });
    req.flush(envelope(beInstrument()));
  });

  it('updateFees: PATCH cùng đường dẫn, đổi % sang bps', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).updateFees('X', { feePct: 0.1, slippagePct: 0.05, tags: ['a'] }).subscribe();
    const req = http.expectOne(`${admin}/X`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ feeBps: 10, slippageBps: 5, tags: ['a'] });
    req.flush(envelope(beInstrument()));
  });

  it('resync: POST /admin/instruments/{id}/resync?from=; lỗi đi lên nguyên vẹn', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).resync('X', '2026-01-01')).catch((e: { status: number }) => e.status);
    const req = http.expectOne((r) => r.url === `${admin}/X/resync`);
    expect(req.request.method).toBe('POST');
    expect(req.request.params.get('from')).toBe('2026-01-01');
    req.flush({}, { status: 409, statusText: 'x' });
    expect(await p).toBe(409);
  });
});

describe('toInstrument: tuổi nến và độ dài lịch sử', () => {
  it('tuổi tính từ lúc nến đóng (giờ mở + 15 phút)', () => {
    const at = (t: string) => toInstrument(beInstrument({ syncState: { status: 'READY', lastClosedOpenTime: t } }), NOW).lagMinutes;
    expect(at('2026-12-11T11:45:00Z')).toBe(0);
    expect(at('2026-12-11T11:30:00Z')).toBe(15);
  });
  it('số tháng lịch sử lấy từ historyStart tới nến mới nhất, không phải tiến độ lần tải gần nhất', () => {
    const i = toInstrument(beInstrument({ syncState: { status: 'READY', historyStart: '2024-12-11T00:00:00Z', lastClosedOpenTime: '2026-12-11T11:40:00Z', backfill: { monthsTotal: 1, monthsDone: 1 } } }), NOW);
    expect(i.historyMonths).toBe(24);
    expect(toInstrument(beInstrument({ syncState: { status: 'NEW', historyStart: '2024-12-11T00:00:00Z' } }), NOW).historyMonths).toBeNull();
  });
});

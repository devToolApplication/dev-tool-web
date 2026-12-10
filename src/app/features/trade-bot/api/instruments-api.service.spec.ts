import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { InstrumentsApiService } from './instruments-api.service';

const base = `${environment.apiUrl.tradeBotUrl}/instruments`;

describe('InstrumentsApiService', () => {
  it('searchInstruments: GET kèm tham số lọc, bỏ tham số rỗng', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).searchInstruments({ q: 'BTC', page: 0, size: 10 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('q')).toBe('BTC');
    expect(req.request.params.get('size')).toBe('10');
    req.flush(envelope({ data: [{ symbol: 'BTCUSDT' }], metadata: { totalElements: 1, totalPages: 1, size: 10, currentPage: 0 } }));
    expect((await p).items[0].symbol).toBe('BTCUSDT');
  });

  it('getStats: GET /instruments/stats', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).getStats().subscribe();
    const req = http.expectOne(`${base}/stats`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope({}));
  });

  it('addInstrument: POST body chỉ có symbol', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).addInstrument('ETHUSDT').subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ symbol: 'ETHUSDT' });
    req.flush(envelope({}));
  });

  it('setActive: PATCH /{id}/active, mã hoá id', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).setActive('A/B', true).subscribe();
    const req = http.expectOne(`${base}/A%2FB/active`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: true });
    req.flush(envelope({}));
  });

  it('updateFees: PUT /{id}/fees với body là phí', () => {
    const http = setupHttp();
    TestBed.inject(InstrumentsApiService).updateFees('X', { feePct: 0.1, slippagePct: 0.05, tags: [] }).subscribe();
    const req = http.expectOne(`${base}/X/fees`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ feePct: 0.1, slippagePct: 0.05, tags: [] });
    req.flush(envelope({}));
  });

  it('resync: POST /{id}/resync với from; lỗi đi lên nguyên vẹn', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(InstrumentsApiService).resync('X', '2026-01-01')).catch((e: { status: number }) => e.status);
    const req = http.expectOne(`${base}/X/resync`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ from: '2026-01-01' });
    req.flush({}, { status: 409, statusText: 'x' });
    expect(await p).toBe(409);
  });
});

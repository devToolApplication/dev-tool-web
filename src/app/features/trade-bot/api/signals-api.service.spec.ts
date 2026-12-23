import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { SignalsApiService } from './signals-api.service';

const base = `${environment.apiUrl.tradeBotUrl}/signals`;

describe('SignalsApiService', () => {
  it('searchSignals: GET /signals kèm tham số và map phân trang', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(SignalsApiService).searchSignals({ page: 0, size: 5 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('size')).toBe('5');
    req.flush(envelope({ data: [], metadata: { totalElements: 0, totalPages: 0, size: 5, currentPage: 0 } }));
    expect((await p).items).toEqual([]);
  });

  it('lọc ở web phần BE chưa hỗ trợ: chiều, và lệnh đã đóng khi xem tín hiệu đang mở', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(SignalsApiService).searchSignals({ status: 'PENDING_ENTRY,ENTERED', side: 'BUY', page: 0, size: 5 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('status')).toBe('PENDING_ENTRY,ENTERED');
    expect(req.request.params.has('side')).toBe(false);
    const row = (id: string, side: string, state: string) => ({ id, side, status: 'ENTERED', outcome: { state } });
    req.flush(envelope({ data: [row('open', 'BUY', 'OPEN'), row('won', 'BUY', 'WIN'), row('sell', 'SELL', 'OPEN')], metadata: { totalElements: 3, totalPages: 1, size: 5, currentPage: 0 } }));
    expect((await p).items.map((s) => s.id)).toEqual(['open']);
  });

  it('getSignal mã hoá id trong URL', () => {
    const http = setupHttp();
    TestBed.inject(SignalsApiService).getSignal('s/1').subscribe();
    http.expectOne(`${base}/s%2F1`).flush(envelope({}));
  });

  it('getLiveSummary: mặc định days=30, truyền days khi có', () => {
    const http = setupHttp();
    const api = TestBed.inject(SignalsApiService);
    api.getLiveSummary().subscribe();
    api.getLiveSummary(7).subscribe();
    const first = http.expectOne((r) => r.url === `${base}/live-summary` && r.params.get('days') === '30');
    first.flush(envelope([]));
    http.expectOne((r) => r.url === `${base}/live-summary` && r.params.get('days') === '7').flush(envelope([]));
  });
});

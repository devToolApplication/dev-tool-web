import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { ExperimentsApiService } from './experiments-api.service';

const base = `${environment.apiUrl.tradeBotUrl}/experiments`;

describe('ExperimentsApiService', () => {
  it('searchExperiments: GET /experiments kèm tham số lọc', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(ExperimentsApiService).searchExperiments({ page: 1, size: 20 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('page')).toBe('1');
    req.flush(envelope({ data: [], metadata: { totalElements: 0, totalPages: 0, size: 20, currentPage: 1 } }));
    expect((await p).items).toEqual([]);
  });

  it('getExperiment mã hoá id; getLeaderboard truyền sort và limit', () => {
    const http = setupHttp();
    const api = TestBed.inject(ExperimentsApiService);
    api.getExperiment('e/1').subscribe();
    api.getLeaderboard('e1', { sort: 'cagr', limit: 5 }).subscribe();
    http.expectOne(`${base}/e%2F1`).flush(envelope({}));
    const board = http.expectOne((r) => r.url === `${base}/e1/leaderboard`);
    expect(board.request.params.get('sort')).toBe('cagr');
    expect(board.request.params.get('limit')).toBe('5');
    board.flush(envelope([]));
  });

  it('lỗi 404 đi lên nguyên vẹn', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(ExperimentsApiService).getExperiment('x')).catch((e: { status: number }) => e.status);
    http.expectOne(`${base}/x`).flush({}, { status: 404, statusText: 'x' });
    expect(await p).toBe(404);
  });
});

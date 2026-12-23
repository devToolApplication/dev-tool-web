import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { OpsApiService } from './ops-api.service';

const base = `${environment.apiUrl.tradeBotAdminUrl}/ops`;

describe('OpsApiService', () => {
  it('getOverview: GET /ops/overview trên admin URL và map về dạng web', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(OpsApiService).getOverview());
    const req = http.expectOne(`${base}/overview`);
    expect(req.request.method).toBe('GET');
    req.flush(
      envelope({
        websocket: { connections: 3, streams: 24, reconnects24h: 4, lagMs: 9000, staleInstruments: ['BINANCE_UM:BTCUSDT'] },
        sync: { lastRunAt: '2026-12-12T01:00:00Z', failing: [{ instrumentId: 'BINANCE_UM:DOGEUSDT', errorCode: 'RATE_LIMITED', at: '2026-12-12T01:00:00Z' }], weightUsed: 10, weightLimit: 2400, http429Last24h: 2, http418Last24h: 0 },
        backfill: [{ instrumentId: 'BINANCE_UM:XRPUSDT', monthsDone: 3, monthsTotal: 30 }],
        queue: {
          active: [{ runId: 'r1', setupCode: 'S', version: 1, status: 'RUNNING', progress: 0.5, startedAt: null }],
          failedRecent: [{ runId: 'r2', setupCode: 'S', version: 1, errorCode: 'NO_DATA', finishedAt: '2026-12-12T00:00:00Z' }],
        },
        aiJobs: { running: 0, recent: [] },
      }),
    );
    const o = await p;
    expect(o.websocket?.state).toBe('SLOW');
    expect(o.sync).toMatchObject({ rateLimit429: 2, failing: [{ symbol: 'DOGEUSDT', error: 'RATE_LIMITED' }] });
    expect(o.backfill).toEqual([{ symbol: 'XRPUSDT', monthsDone: 3, monthsTotal: 30 }]);
    expect(o.queue?.[0]).toMatchObject({ runId: 'r1', position: 1, status: 'RUNNING' });
    expect(o.recentFailed[0]).toMatchObject({ runId: 'r2', errorMessage: 'NO_DATA' });
    expect(o.issues.map((i) => i.area)).toEqual(['websocket', 'sync']);
  });

  it('getOverview: không có kết nối websocket → DOWN', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(OpsApiService).getOverview());
    http.expectOne(`${base}/overview`).flush(envelope({ websocket: { connections: 0 } }));
    expect((await p).websocket?.state).toBe('DOWN');
  });

  it('cancelRun: DELETE /runs/{id} trên API chính, trả void', () => {
    const http = setupHttp();
    let result: unknown = 'chưa';
    TestBed.inject(OpsApiService).cancelRun('r/1').subscribe((v) => (result = v));
    const req = http.expectOne(`${environment.apiUrl.tradeBotUrl}/runs/r%2F1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(envelope(null));
    expect(result).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { OpsApiService } from './ops-api.service';

const base = `${environment.apiUrl.tradeBotAdminUrl}/ops`;

describe('OpsApiService', () => {
  it('getOverview: GET /ops/overview trên admin URL', () => {
    const http = setupHttp();
    TestBed.inject(OpsApiService).getOverview().subscribe();
    const req = http.expectOne(`${base}/overview`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope({}));
  });

  it('cancelRun: POST /ops/runs/{id}/cancel, trả void', () => {
    const http = setupHttp();
    let result: unknown = 'chưa';
    TestBed.inject(OpsApiService).cancelRun('r/1').subscribe((v) => (result = v));
    const req = http.expectOne(`${base}/runs/r%2F1/cancel`);
    expect(req.request.method).toBe('POST');
    req.flush(envelope(null));
    expect(result).toBeUndefined();
  });
});

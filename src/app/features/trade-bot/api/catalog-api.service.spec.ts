import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { CatalogApiService } from './catalog-api.service';

describe('CatalogApiService', () => {
  it('listRuleTypes: GET /catalog/rule-types và bóc envelope', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CatalogApiService).listRuleTypes());
    const req = http.expectOne(`${environment.apiUrl.tradeBotUrl}/catalog/rule-types`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope([{ type: 'EMA_CROSS' }]));
    expect(await p).toEqual([{ type: 'EMA_CROSS' }]);
  });

  it('lỗi HTTP đi lên nguyên vẹn, không bị nuốt', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CatalogApiService).listRuleTypes()).catch((e: { status: number }) => e.status);
    http.expectOne(`${environment.apiUrl.tradeBotUrl}/catalog/rule-types`).flush({}, { status: 500, statusText: 'x' });
    expect(await p).toBe(500);
  });
});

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
    req.flush(
      envelope([
        {
          name: 'zone_touch',
          concepts: ['SR', 'ZONE'],
          params: { properties: { lookback: { type: 'integer', minimum: 5, maximum: 100, default: 20 }, mode: { type: 'string', enum: ['a'] } } },
          facts: ['zoneId'],
        },
      ]),
    );
    expect(await p).toEqual([
      {
        evaluator: 'zone_touch',
        concept: 'SR',
        description: '',
        params: [
          { name: 'lookback', kind: 'number', min: 5, max: 100, step: null, values: [], default: 20 },
          { name: 'mode', kind: 'choice', min: null, max: null, step: null, values: ['a'], default: null },
        ],
        facts: ['zoneId'],
      },
    ]);
  });

  it('lỗi HTTP đi lên nguyên vẹn, không bị nuốt', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CatalogApiService).listRuleTypes()).catch((e: { status: number }) => e.status);
    http.expectOne(`${environment.apiUrl.tradeBotUrl}/catalog/rule-types`).flush({}, { status: 500, statusText: 'x' });
    expect(await p).toBe(500);
  });
});

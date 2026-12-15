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
          { name: 'lookback', kind: 'integer', min: 5, max: 100, default: 20, step: null, values: [], required: false, defaultValue: 20 },
          { name: 'mode', kind: 'enum', min: null, max: null, default: null, step: null, values: ['a'], required: false, defaultValue: undefined },
        ],
        conditionals: [],
        facts: ['zoneId'],
      },
    ]);
  });

  it('getExitTypes: GET /catalog/exit-types và map về ExitTypes', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CatalogApiService).getExitTypes());
    const req = http.expectOne(`${environment.apiUrl.tradeBotUrl}/catalog/exit-types`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope({ stopLoss: [{ type: 'ATR', params: { mult: { min: 0.5, max: 5, step: 0.1 } } }], takeProfit: [], timeExit: { type: 'BARS', params: {} }, guards: {}, entry: 'NEXT_OPEN' }));
    const r = await p;
    expect(r.stopLoss[0].type).toBe('ATR');
    expect(r.stopLoss[0].params['mult'].max).toBe(5);
    expect(r.entry).toBe('NEXT_OPEN');
  });

  it('lỗi HTTP đi lên nguyên vẹn, không bị nuốt', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CatalogApiService).listRuleTypes()).catch((e: { status: number }) => e.status);
    http.expectOne(`${environment.apiUrl.tradeBotUrl}/catalog/rule-types`).flush({}, { status: 500, statusText: 'x' });
    expect(await p).toBe(500);
  });
});

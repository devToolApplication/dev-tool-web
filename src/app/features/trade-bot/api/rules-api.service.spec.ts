import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../testing/api-spec.helpers';
import { RulesApiService } from './rules-api.service';

const root = environment.apiUrl.tradeBotUrl;
const base = `${root}/rules`;

describe('RulesApiService', () => {
  it('searchRules: GET /rules kèm tham số lọc', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(RulesApiService).searchRules({ q: 'ema', status: 'ACTIVE' }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('q')).toBe('ema');
    expect(req.request.params.get('status')).toBe('ACTIVE');
    req.flush(envelope({ data: [{ code: 'R1' }], metadata: { totalElements: 1, totalPages: 1, size: 10, currentPage: 0 } }));
    expect((await p).items[0].code).toBe('R1');
  });

  it('getRule và listRuleVersions mã hoá code trong URL', () => {
    const http = setupHttp();
    const api = TestBed.inject(RulesApiService);
    api.getRule('A B').subscribe();
    api.listRuleVersions('A B').subscribe();
    http.expectOne(`${base}/A%20B`).flush(envelope({}));
    http.expectOne(`${base}/A%20B/versions`).flush(envelope([]));
  });

  it('validateRule: POST /rules/validate, trả danh sách lỗi', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(RulesApiService).validateRule({ a: 1 }));
    const req = http.expectOne(`${base}/validate`);
    expect(req.request.body).toEqual({ spec: { a: 1 } });
    req.flush(envelope({ errors: [{ field: 'entry' }] }));
    expect(await p).toEqual([{ field: 'entry' }]);
  });

  it('createRule và activateRule dùng đúng method, path, body', () => {
    const http = setupHttp();
    const api = TestBed.inject(RulesApiService);
    api.createRule({ x: 1 }).subscribe();
    api.activateRule('R', 3).subscribe();
    const create = http.expectOne((r) => r.url === base && r.method === 'POST');
    expect(create.request.body).toEqual({ spec: { x: 1 } });
    create.flush(envelope({}));
    const activate = http.expectOne(`${base}/R/versions/3/activate`);
    expect(activate.request.method).toBe('POST');
    activate.flush(envelope({}));
  });

  it('previewRule gọi /rules/preview, previewSetup gọi /setups/preview', () => {
    const http = setupHttp();
    const api = TestBed.inject(RulesApiService);
    const req = { instrumentId: 'BTCUSDT' } as never;
    api.previewRule(req).subscribe();
    api.previewSetup(req).subscribe();
    http.expectOne(`${base}/preview`).flush(envelope({}));
    http.expectOne(`${root}/setups/preview`).flush(envelope({}));
  });
});

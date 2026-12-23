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

  it('getRule ghép chi tiết với phiên bản mới nhất vì RuleDetailResponse không có spec', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(RulesApiService).getRule('A B'));
    http.expectOne(`${base}/A%20B`).flush(envelope({ code: 'A B', name: 'n', concepts: ['ZONE'], evaluator: 'zone_touch', versions: [{ version: 1, status: 'ARCHIVED' }, { version: 2, status: 'ACTIVE' }], usedBySetups: [{ code: 'S' }] }));
    http.expectOne(`${base}/A%20B/versions/2`).flush(envelope({ version: 2, status: 'ACTIVE', spec: { alias: 'x' } }));
    expect(await p).toEqual({ code: 'A B', name: 'n', concepts: ['ZONE'], evaluator: 'zone_touch', version: 2, status: 'ACTIVE', setupCount: 1, spec: { alias: 'x' } });
  });

  it('validateRule gửi đủ code, name, concepts; hợp lệ → rỗng, 400 → lỗi theo trường', async () => {
    const http = setupHttp();
    const api = TestBed.inject(RulesApiService);
    const body = { code: 'R1', name: 'Rule 1', concepts: ['TREND'], spec: { a: 1 } };
    const ok = firstValueFrom(api.validateRule(body));
    const req = http.expectOne(`${base}/validate`);
    expect(req.request.body).toEqual(body);
    req.flush(envelope({ valid: true, warmupBars: 5, facts: [] }));
    expect(await ok).toEqual([]);
    const bad = firstValueFrom(api.validateRule(body));
    http.expectOne(`${base}/validate`).flush({ errorMessage: 'sai', data: { errors: [{ field: 'spec.a', message: 'thiếu' }] } }, { status: 400, statusText: 'Bad Request' });
    expect(await bad).toEqual([{ field: 'spec.a', message: 'thiếu' }]);
  });

  it('createRuleWithMeta gửi code, name, concepts và spec (BE bắt buộc đủ)', () => {
    const http = setupHttp();
    TestBed.inject(RulesApiService).createRuleWithMeta({ code: 'R1', name: 'Rule 1', concepts: ['TREND'], spec: { alias: 'root' } }).subscribe();
    const req = http.expectOne((r) => r.url === base && r.method === 'POST');
    expect(req.request.body).toEqual({ code: 'R1', name: 'Rule 1', concepts: ['TREND'], spec: { alias: 'root' } });
    req.flush(envelope({ code: 'R1', version: 1 }));
  });

  it('activateRule dùng đúng method và path', () => {
    const http = setupHttp();
    TestBed.inject(RulesApiService).activateRule('R', 3).subscribe();
    const activate = http.expectOne(`${base}/R/versions/3/activate`);
    expect(activate.request.method).toBe('POST');
    activate.flush(envelope({}));
  });

  it('previewRule gọi /rules/preview, previewSetup gọi /setups/preview với body đúng hợp đồng BE', () => {
    const http = setupHttp();
    const api = TestBed.inject(RulesApiService);
    const req = { instrumentId: 'BTCUSDT', tf: 'H1', from: 0, to: 1000, spec: { kind: 'ATOMIC' } } as never;
    api.previewRule(req).subscribe();
    api.previewSetup(req).subscribe();
    const rule = http.expectOne(`${base}/preview`);
    expect(rule.request.body).toMatchObject({ instrumentId: 'BINANCE_UM:BTCUSDT', from: '1970-01-01T00:00:00.000Z' });
    rule.flush(envelope({}));
    http.expectOne(`${root}/setups/preview`).flush(envelope({}));
  });

  it('ref không kèm phiên bản thì tra bản mới nhất trước khi xem trước', () => {
    const http = setupHttp();
    const api = TestBed.inject(RulesApiService);
    api.previewRule({ instrumentId: 'BTCUSDT', tf: 'H1', from: 0, to: 1000, ref: 'RS' } as never).subscribe();
    http.expectOne(`${base}/RS/versions`).flush(envelope([{ version: 1 }, { version: 3 }]));
    const post = http.expectOne(`${base}/preview`);
    expect(post.request.body.ref).toEqual({ kind: 'RULE', code: 'RS', version: 3 });
    post.flush(envelope({}));
  });
});

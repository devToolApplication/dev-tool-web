import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import type { ServiceTargetInput } from '../models/service-target.model';
import { ServiceTargetsApiService } from './service-targets-api.service';

const base = `${environment.apiUrl.jobSchedulerAdminUrl}/service-targets`;

const beService = (over: Record<string, unknown> = {}) => ({
  code: 'trade-bot',
  name: 'Trade bot',
  baseUrl: 'http://trade-bot:8080',
  defaultTimeoutMs: 30000,
  defaultHeaders: {},
  healthPath: '/actuator/health',
  auth: { type: 'NONE' },
  enabled: true,
  ...over,
});

const input: ServiceTargetInput = {
  code: 'trade-bot',
  name: 'Trade bot',
  description: '',
  baseUrl: 'http://trade-bot:8080',
  defaultTimeoutMs: 30000,
  defaultHeaders: {},
  healthPath: '/actuator/health',
  auth: { type: 'NONE' },
  enabled: true,
};

describe('ServiceTargetsApiService', () => {
  it('search gửi page/size/keyword/enabled và trả Page đã ánh xạ', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.search({ page: 1, size: 10, keyword: 'bot', enabled: true }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe('10');
    expect(req.request.params.get('keyword')).toBe('bot');
    expect(req.request.params.get('enabled')).toBe('true');
    req.flush(envelope({ data: [beService()], metadata: { pageNumber: 1, pageSize: 10, totalElements: 11, totalPages: 2 } }));
    const page = await result;
    expect(page.items[0]).toMatchObject({ code: 'trade-bot', authType: 'NONE' });
    expect(page.totalElements).toBe(11);
    http.verify();
  });

  it('search bỏ keyword rỗng và enabled chưa chọn', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.search({ page: 0, size: 10 }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.has('keyword')).toBe(false);
    expect(req.request.params.has('enabled')).toBe(false);
    req.flush(envelope({ data: [], metadata: {} }));
    await result;
  });

  it('get đọc serviceTarget và mã hoá code trong URL', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.get('a b'));
    const req = http.expectOne(`${base}/a%20b`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope({ serviceTarget: beService({ code: 'a b' }) }));
    expect((await result).code).toBe('a b');
  });

  it('create POST body theo hợp đồng BE', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.create(input));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({ code: 'trade-bot', baseUrl: 'http://trade-bot:8080', auth: { type: 'NONE' } });
    req.flush(envelope({ serviceTarget: beService() }));
    expect((await result).code).toBe('trade-bot');
  });

  it('update PUT tới /:code', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.update('trade-bot', input));
    const req = http.expectOne(`${base}/trade-bot`);
    expect(req.request.method).toBe('PUT');
    req.flush(envelope({ serviceTarget: beService({ name: 'Mới' }) }));
    expect((await result).name).toBe('Mới');
  });

  it('remove DELETE và chấp nhận 204 không có body', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.remove('trade-bot'));
    const req = http.expectOne(`${base}/trade-bot`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await expect(result).resolves.toBeNull();
  });

  it('check POST /:code/actions/check', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.check('trade-bot'));
    const req = http.expectOne(`${base}/trade-bot/actions/check`);
    expect(req.request.method).toBe('POST');
    req.flush(envelope({ ok: true, status: 200, latencyMs: 20 }));
    expect(await result).toEqual({ ok: true, status: 200, latencyMs: 20, error: null });
  });

  it('options đọc danh sách chọn', async () => {
    const http = setupHttp();
    const api = TestBed.inject(ServiceTargetsApiService);
    const result = firstValueFrom(api.options());
    http.expectOne(`${base}/options`).flush(envelope({ options: [{ code: 'a', name: 'A', enabled: true }] }));
    expect(await result).toEqual([{ code: 'a', name: 'A', enabled: true }]);
  });
});

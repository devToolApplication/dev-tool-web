import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import type { CredentialInput } from '../models/credential.model';
import { CredentialsApiService } from './credentials-api.service';

const base = () => `${environment.apiUrl.toolMcrsAdminUrl}/credentials`;
const input = (over: Partial<CredentialInput> = {}): CredentialInput => ({
  title: '', site: ' https://github.com ', username: ' ops ', password: '', totp: '', note: '', ...over,
});

describe('CredentialsApiService', () => {
  it('search: gửi q/page/size và chuẩn hóa trang', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CredentialsApiService).search({ q: ' git ', page: 1, size: 10 }));
    const req = http.expectOne((r) => r.url === base());
    expect(req.request.params.get('q')).toBe('git');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe('10');
    req.flush(envelope({
      data: [{ id: 'a1', title: '', site: 'github.com', username: 'ops', hasTotp: true, updatedAt: '2026-12-18T01:00:00Z' }],
      metadata: { currentPage: 1, size: 10, totalElements: 11, totalPages: 2 },
    }));
    const page = await p;
    expect(page.totalElements).toBe(11);
    expect(page.items[0]).toMatchObject({ id: 'a1', title: null, hasTotp: true });
    http.verify();
  });

  it('search: không gửi q khi rỗng', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CredentialsApiService).search({ q: null, page: 0, size: 10 }));
    const req = http.expectOne((r) => r.url === base());
    expect(req.request.params.has('q')).toBe(false);
    req.flush(envelope({ data: [], metadata: {} }));
    await p;
    http.verify();
  });

  it('create: bỏ trường tùy chọn rỗng và cắt khoảng trắng', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(CredentialsApiService).create(input({ password: 'pw' })));
    const req = http.expectOne(base());
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ site: 'https://github.com', username: 'ops', password: 'pw' });
    req.flush(envelope({ id: 'a1', site: 'github.com', username: 'ops', version: 0 }));
    expect((await p).version).toBe(0);
    http.verify();
  });

  it('update: bí mật bỏ trống thì không gửi; null thì xóa; kèm version', async () => {
    const http = setupHttp();
    const svc = TestBed.inject(CredentialsApiService);
    const keep = firstValueFrom(svc.update('a1', input(), 3));
    const r1 = http.expectOne(`${base()}/a1`);
    expect(r1.request.method).toBe('PUT');
    expect(r1.request.body).toEqual({ title: null, site: 'https://github.com', username: 'ops', version: 3 });
    r1.flush(envelope({ id: 'a1', site: 'github.com', username: 'ops', version: 4 }));
    await keep;

    const drop = firstValueFrom(svc.update('a1', input({ totp: null, note: null, password: 'new' }), 4));
    const r2 = http.expectOne(`${base()}/a1`);
    expect(r2.request.body).toMatchObject({ password: 'new', totp: null, note: null, version: 4 });
    r2.flush(envelope({ id: 'a1', site: 'github.com', username: 'ops', version: 5 }));
    await drop;
    http.verify();
  });

  it('getPassword/getNote/getTotp/remove đúng URL và bóc envelope', async () => {
    const http = setupHttp();
    const svc = TestBed.inject(CredentialsApiService);
    const pw = firstValueFrom(svc.getPassword('a/1'));
    http.expectOne(`${base()}/a%2F1/password`).flush(envelope({ password: 'S3cret' }));
    expect(await pw).toBe('S3cret');

    const note = firstValueFrom(svc.getNote('a1'));
    http.expectOne(`${base()}/a1/note`).flush(envelope({ note: 'hello' }));
    expect(await note).toBe('hello');

    const totp = firstValueFrom(svc.getTotp('a1'));
    http.expectOne(`${base()}/a1/totp`).flush(envelope({ code: '123456', secondsRemaining: 17, period: 30 }));
    expect(await totp).toEqual({ code: '123456', secondsRemaining: 17, period: 30 });

    const del = firstValueFrom(svc.remove('a1'));
    const req = http.expectOne(`${base()}/a1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    await del;
    http.verify();
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SKIP_UNAUTHORIZED_LOGOUT } from '@core/http/auth-context';
import { environment } from '../../../../enviroment/environment';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CredentialVaultApiService } from './credential-vault-api.service';

const URL = `${environment.apiUrl.toolMcrsAdminUrl}/credentials`;

describe('CredentialVaultApiService', () => {
  let api: CredentialVaultApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CredentialVaultApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('findByLogin uses the credentials URL, bounded query, paging and auth context', () => {
    let result: unknown;
    api.findByLogin(`${'a'.repeat(100)}tail`, 'chatgpt.com').subscribe((value) => result = value);
    const request = http.expectOne((candidate) => candidate.url === URL);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('q')).toBe('a'.repeat(100));
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('100');
    expect(request.request.context.get(SKIP_UNAUTHORIZED_LOGOUT)).toBe(true);
    request.flush({ data: { data: [] } });
    expect(result).toBeNull();
  });

  it('does not match a Claude login to a ChatGPT vault entry with the same email', () => {
    let result: unknown;
    api.findByLogin('owner@example.test', 'claude.ai').subscribe((value) => result = value);
    const request = http.expectOne((candidate) => candidate.url === URL);
    request.flush({ data: { data: [{ id: 'cred-chatgpt', site: 'chatgpt.com', username: 'owner@example.test' }] } });
    expect(result).toBeNull();
  });

  it('create sends the exact body and omits an empty totp', () => {
    let result: unknown;
    api.create({ title: 'Owner', site: 'chatgpt.com', username: 'owner@example.test', password: 'pass', totp: '' }).subscribe((value) => result = value);
    const request = http.expectOne(URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ title: 'Owner', site: 'chatgpt.com', username: 'owner@example.test', password: 'pass' });
    expect(request.request.context.get(SKIP_UNAUTHORIZED_LOGOUT)).toBe(true);
    request.flush({ data: { id: 'cred-1', title: 'Owner', site: 'chatgpt.com', username: 'owner@example.test' } });
    expect(result).toEqual({ id: 'cred-1', site: 'chatgpt.com', username: 'owner@example.test' });
  });

  it('create includes a non-empty totp in the request body', () => {
    api.create({ title: 'Owner', site: 'chatgpt.com', username: 'owner@example.test', password: 'pass', totp: 'JBSWY3DPEHPK3PXP' }).subscribe();
    const request = http.expectOne(URL);
    expect(request.request.body).toEqual({ title: 'Owner', site: 'chatgpt.com', username: 'owner@example.test', password: 'pass', totp: 'JBSWY3DPEHPK3PXP' });
    request.flush({ data: { id: 'cred-1', site: 'chatgpt.com', username: 'owner@example.test' } });
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SKIP_UNAUTHORIZED_LOGOUT } from '@core/http/auth-context';
import { environment } from '../../../../enviroment/environment';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProviderAccountsApiService } from './provider-accounts-api.service';

const URL = `${environment.apiUrl.aiSdkAdminUrl}/provider-accounts`;
const accountResponse = {
  id: 'acct-1', provider: 'CODEX', authType: 'API_KEY', label: 'Work', status: 'ACTIVE',
  credentialId: null,
  maxConcurrent: 3, running: 0, cooldownUntil: null, plan: null,
  windows: [{ usedPercent: 37, windowMinutes: 300, resetsAt: '2026-12-26T13:00:00.000Z' }],
  quotaReadAt: '2026-12-26T12:00:00.000Z', lastUsedAt: null,
  createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
};
const loginResponse = {
  loginId: 'login-1', status: 'PENDING', verificationUrl: 'https://auth.example/activate',
  userCode: 'ABCD-EFGH', method: 'DEVICE', authUrl: null, accountEmail: null,
  expiresAt: '2026-12-26T12:05:00.000Z', accountId: null, errorMessage: null,
};

describe('ProviderAccountsApiService', () => {
  let api: ProviderAccountsApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ProviderAccountsApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('list: GET provider accounts with size 100 and unwraps data.data', () => {
    let rows: readonly unknown[] = [];
    api.list().subscribe((value) => rows = value);
    const request = http.expectOne(`${URL}?size=100`);
    expect(request.request.method).toBe('GET');
    request.flush({ data: { data: [accountResponse] } });
    expect(rows).toHaveLength(1);
  });
  it('createApiKey: POST provider CODEX and authType API_KEY', () => {
    api.createApiKey({ provider: 'CODEX', label: 'Work', apiKey: 'sk-test-provider-key', maxConcurrent: 3 }).subscribe();
    const request = http.expectOne(URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ provider: 'CODEX', authType: 'API_KEY', label: 'Work', apiKey: 'sk-test-provider-key', maxConcurrent: 3 });
    request.flush({ data: accountResponse });
  });
  it('createApiKey: POST the selected provider', () => {
    api.createApiKey({ provider: 'CLAUDE', label: 'Claude work', apiKey: 'sk-test-provider-key', maxConcurrent: 3 }).subscribe();
    const request = http.expectOne(URL);
    expect(request.request.body.provider).toBe('CLAUDE');
    request.flush({ data: { ...accountResponse, provider: 'CLAUDE' } });
  });
  it('update: PATCH id with only requested changes', () => {
    api.update('acct-1', { label: 'Work renamed' }).subscribe();
    const request = http.expectOne(`${URL}/acct-1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ label: 'Work renamed' });
    request.flush({ data: accountResponse });
  });
  it('remove: DELETE id', () => {
    api.remove('acct-1').subscribe();
    const request = http.expectOne(`${URL}/acct-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush({ data: { id: 'acct-1' } });
  });
  it('startLogin: POST label and maxConcurrent', () => {
    api.startLogin({ label: 'Work', maxConcurrent: 3 }).subscribe();
    const request = http.expectOne(`${URL}/logins`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ label: 'Work', maxConcurrent: 3 });
    request.flush({ data: loginResponse });
  });
  it('startLogin: POST selected provider', () => {
    api.startLogin({ provider: 'CLAUDE', label: 'Claude work', method: 'CODE' }).subscribe();
    const request = http.expectOne(`${URL}/logins`);
    expect(request.request.body).toEqual({ provider: 'CLAUDE', label: 'Claude work', method: 'CODE' });
    request.flush({ data: { ...loginResponse, method: 'CODE' } });
  });
  it('getLogin: GET login id', () => {
    api.getLogin('login-1').subscribe();
    const request = http.expectOne(`${URL}/logins/login-1`);
    expect(request.request.method).toBe('GET');
    request.flush({ data: loginResponse });
  });
  it('submitCallback: POST logins/{id}/callback with callbackSecretUrl', () => {
    api.submitCallback('login-1', 'http://127.0.0.1:1455/auth/callback?code=secret&state=state').subscribe();
    const request = http.expectOne(`${URL}/logins/login-1/callback`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ callbackSecretUrl: 'http://127.0.0.1:1455/auth/callback?code=secret&state=state' });
    request.flush({ data: loginResponse });
  });
  it('submitCode: POST logins/{id}/code with loginSecretCode', () => {
    api.submitCode('login-1', 'secret-code').subscribe();
    const request = http.expectOne(`${URL}/logins/login-1/code`);
    expect(request.request.body).toEqual({ loginSecretCode: 'secret-code' });
    request.flush({ data: { ...loginResponse, method: 'CODE' } });
  });
  it('cancelLogin: DELETE login id', () => {
    api.cancelLogin('login-1').subscribe();
    const request = http.expectOne(`${URL}/logins/login-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush({ data: { loginId: 'login-1' } });
  });
  it('a 401 does not log the user out', () => {
    api.list().subscribe({ error: () => undefined });
    const request = http.expectOne(`${URL}?size=100`);
    expect(request.request.context.get(SKIP_UNAUTHORIZED_LOGOUT)).toBe(true);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });
  });
});

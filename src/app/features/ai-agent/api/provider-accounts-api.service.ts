import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { SKIP_UNAUTHORIZED_LOGOUT } from '@core/http/auth-context';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { LoginDto, ProviderAccountDto } from '../models/provider-account.dto';
import { toProviderAccount } from '../models/provider-account.mapper';
import type { AccountChanges, DeviceLogin, NewApiKeyAccount, NewLogin, ProviderAccount } from '../models/provider-account.model';

@Injectable({ providedIn: 'root' })
export class ProviderAccountsApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl.aiSdkAdminUrl}/provider-accounts`;
  private readonly context = new HttpContext().set(SKIP_UNAUTHORIZED_LOGOUT, true);

  list(): Observable<readonly ProviderAccount[]> {
    return this.http.get<BaseResponse<{ data: ProviderAccountDto[] }>>(`${this.url}?size=100`, { context: this.context }).pipe(
      map(unwrapData), map((response) => response.data.map(toProviderAccount)),
    );
  }
  createApiKey(input: NewApiKeyAccount): Observable<ProviderAccount> {
    return this.http.post<BaseResponse<ProviderAccountDto>>(this.url, { ...input, authType: 'API_KEY' }, { context: this.context }).pipe(map(unwrapData), map(toProviderAccount));
  }
  update(id: string, changes: AccountChanges): Observable<ProviderAccount> {
    return this.http.patch<BaseResponse<ProviderAccountDto>>(`${this.url}/${encodeURIComponent(id)}`, changes, { context: this.context }).pipe(map(unwrapData), map(toProviderAccount));
  }
  remove(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { context: this.context }).pipe(map(() => undefined));
  }
  startLogin(input: NewLogin): Observable<DeviceLogin> {
    return this.http.post<BaseResponse<LoginDto>>(`${this.url}/logins`, input, { context: this.context }).pipe(map(unwrapData));
  }
  getLogin(loginId: string): Observable<DeviceLogin> {
    return this.http.get<BaseResponse<LoginDto>>(`${this.url}/logins/${encodeURIComponent(loginId)}`, { context: this.context }).pipe(map(unwrapData));
  }
  submitCallback(loginId: string, callbackSecretUrl: string): Observable<DeviceLogin> {
    return this.http.post<BaseResponse<LoginDto>>(`${this.url}/logins/${encodeURIComponent(loginId)}/callback`, { callbackSecretUrl }, { context: this.context }).pipe(map(unwrapData));
  }
  submitCode(loginId: string, loginSecretCode: string): Observable<DeviceLogin> {
    return this.http.post<BaseResponse<LoginDto>>(`${this.url}/logins/${encodeURIComponent(loginId)}/code`, { loginSecretCode }, { context: this.context }).pipe(map(unwrapData));
  }
  cancelLogin(loginId: string): Observable<void> {
    return this.http.delete(`${this.url}/logins/${encodeURIComponent(loginId)}`, { context: this.context }).pipe(map(() => undefined));
  }
}

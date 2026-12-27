import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { SKIP_UNAUTHORIZED_LOGOUT } from '@core/http/auth-context';
import type { BaseResponse, PageDto } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { NewVaultEntry, VaultEntry } from '../models/vault-entry.model';
import { matchesLogin } from '../models/vault-match';
import type { VaultSite } from '../models/vault-match';

@Injectable({ providedIn: 'root' })
export class CredentialVaultApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl.toolMcrsAdminUrl}/credentials`;
  private readonly context = new HttpContext().set(SKIP_UNAUTHORIZED_LOGOUT, true);

  findByLogin(email: string, site: VaultSite): Observable<VaultEntry | null> {
    const params = toHttpParams({ q: email.slice(0, 100), page: 0, size: 100 });
    return this.http.get<BaseResponse<PageDto<VaultEntry>>>(this.url, { params, context: this.context }).pipe(
      map(unwrapData),
      map((page) => page.data?.find((entry) => matchesLogin(entry, email, site)) ?? null),
    );
  }

  create(entry: NewVaultEntry): Observable<VaultEntry> {
    const body = {
      title: entry.title,
      site: entry.site,
      username: entry.username,
      password: entry.password,
      ...(entry.totp?.trim() ? { totp: entry.totp.trim() } : {}),
    };
    return this.http.post<BaseResponse<VaultEntry>>(this.url, body, { context: this.context }).pipe(
      map(unwrapData),
      map(({ id, site, username }) => ({ id, site, username })),
    );
  }
}

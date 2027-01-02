import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { SKIP_UNAUTHORIZED_LOGOUT } from '@core/http/auth-context';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { TokenUsageQuery, TokenUsageReport } from '../models/token-usage.model';

@Injectable({ providedIn: 'root' })
export class TokenUsageApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl.aiSdkAdminUrl}/token-usage`;
  private readonly context = new HttpContext().set(SKIP_UNAUTHORIZED_LOGOUT, true);

  report(query: TokenUsageQuery): Observable<TokenUsageReport> {
    return this.http
      .get<BaseResponse<TokenUsageReport>>(this.url, {
        params: toHttpParams(query),
        context: this.context,
      })
      .pipe(map(unwrapData));
  }
}

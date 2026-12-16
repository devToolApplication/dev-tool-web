import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type {
  TokenClientConfigDto,
  TokenClientDto,
  TokenInfoDto,
} from '../models/token-client.dto';
import { toTokenClient, toTokenClientConfig, toTokenInfo } from '../models/token-client.mapper';
import type { TokenClient, TokenClientConfig, TokenInfo } from '../models/token-client.model';
import type { TokenClientId } from '../models/token-client-status';
import type { TokenErrorDto } from '../models/token-error.dto';
import { toTokenError } from '../models/token-error.mapper';
import type { TokenError } from '../models/token-error.model';

const tokenClientsUrl = () => `${environment.apiUrl.toolMcrsAdminUrl}/token-clients`;

@Injectable({ providedIn: 'root' })
export class TokenClientsApiService {
  private readonly http = inject(HttpClient);

  getClients(): Observable<readonly TokenClient[]> {
    return this.http
      .get<BaseResponse<readonly TokenClientDto[]>>(tokenClientsUrl())
      .pipe(map(unwrapData), map((clients) => clients.map(toTokenClient)));
  }

  getConfig(): Observable<TokenClientConfig> {
    return this.http
      .get<BaseResponse<TokenClientConfigDto>>(`${tokenClientsUrl()}/config`)
      .pipe(map(unwrapData), map(toTokenClientConfig));
  }

  getRecentErrors(hours = 24): Observable<readonly TokenError[]> {
    const params = new HttpParams().set('hours', hours);
    return this.http
      .get<BaseResponse<readonly TokenErrorDto[]>>(`${tokenClientsUrl()}/errors`, { params })
      .pipe(map(unwrapData), map((errors) => errors.map(toTokenError)));
  }

  getToken(clientId: TokenClientId): Observable<TokenInfo> {
    return this.http
      .get<BaseResponse<TokenInfoDto>>(`${tokenClientsUrl()}/${encodeURIComponent(clientId)}/token`)
      .pipe(map(unwrapData), map(toTokenInfo));
  }

  refreshToken(clientId: TokenClientId): Observable<TokenInfo> {
    return this.http
      .post<BaseResponse<TokenInfoDto>>(
        `${tokenClientsUrl()}/${encodeURIComponent(clientId)}/token/refresh`,
        {},
      )
      .pipe(map(unwrapData), map(toTokenInfo));
  }
}

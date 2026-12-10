import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { OpsOverview } from '../models/ops/ops.model';

const base = () => `${environment.apiUrl.tradeBotAdminUrl}/ops`;

@Injectable({ providedIn: 'root' })
export class OpsApiService {
  private readonly http = inject(HttpClient);

  getOverview(): Observable<OpsOverview> {
    return this.http.get<BaseResponse<OpsOverview>>(`${base()}/overview`).pipe(map((r) => unwrapData(r)));
  }

  cancelRun(runId: string): Observable<void> {
    return this.http.post<BaseResponse<unknown>>(`${base()}/runs/${encodeURIComponent(runId)}/cancel`, {}).pipe(map(() => undefined));
  }
}

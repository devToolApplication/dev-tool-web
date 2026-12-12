import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toOpsOverview } from '../models/ops/ops.mapper';
import type { OpsOverview } from '../models/ops/ops.model';

const base = () => `${environment.apiUrl.tradeBotAdminUrl}/ops`;

@Injectable({ providedIn: 'root' })
export class OpsApiService {
  private readonly http = inject(HttpClient);

  getOverview(): Observable<OpsOverview> {
    return this.http.get<BaseResponse<unknown>>(`${base()}/overview`).pipe(map((r) => toOpsOverview(unwrapData(r), Date.now())));
  }

  cancelRun(runId: string): Observable<void> {
    return this.http.delete<BaseResponse<unknown>>(`${environment.apiUrl.tradeBotUrl}/runs/${encodeURIComponent(runId)}`).pipe(map(() => undefined));
  }
}

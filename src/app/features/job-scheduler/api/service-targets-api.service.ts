import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toServiceCheckResult, toServiceTargetBody, toServiceTargetOption, toServiceTargetRow } from '../models/service-target.mapper';
import type {
  ServiceCheckResult,
  ServiceTargetInput,
  ServiceTargetOption,
  ServiceTargetRow,
  ServiceTargetSearchCriteria,
} from '../models/service-target.model';

const base = () => `${environment.apiUrl.jobSchedulerAdminUrl}/service-targets`;
const one = (code: string) => `${base()}/${encodeURIComponent(code)}`;

interface ServiceTargetEnvelope {
  serviceTarget?: unknown;
}

@Injectable({ providedIn: 'root' })
export class ServiceTargetsApiService {
  private readonly http = inject(HttpClient);

  search(c: ServiceTargetSearchCriteria): Observable<Page<ServiceTargetRow>> {
    const params = toHttpParams({ page: c.page, size: c.size, keyword: c.keyword?.trim(), enabled: c.enabled });
    return this.http
      .get<BaseResponse<PageDto<unknown>>>(base(), { params })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toServiceTargetRow(d))));
  }

  get(code: string): Observable<ServiceTargetRow> {
    return this.http.get<BaseResponse<ServiceTargetEnvelope>>(one(code)).pipe(map((r) => toServiceTargetRow(unwrapData(r).serviceTarget)));
  }

  create(input: ServiceTargetInput): Observable<ServiceTargetRow> {
    return this.http
      .post<BaseResponse<ServiceTargetEnvelope>>(base(), toServiceTargetBody(input))
      .pipe(map((r) => toServiceTargetRow(unwrapData(r).serviceTarget)));
  }

  update(code: string, input: ServiceTargetInput): Observable<ServiceTargetRow> {
    return this.http
      .put<BaseResponse<ServiceTargetEnvelope>>(one(code), toServiceTargetBody(input))
      .pipe(map((r) => toServiceTargetRow(unwrapData(r).serviceTarget)));
  }

  /** BE trả 204 không có body. */
  remove(code: string): Observable<null> {
    return this.http.delete<null>(one(code));
  }

  check(code: string): Observable<ServiceCheckResult> {
    return this.http.post<BaseResponse<unknown>>(`${one(code)}/actions/check`, {}).pipe(map((r) => toServiceCheckResult(unwrapData(r))));
  }

  options(): Observable<ServiceTargetOption[]> {
    return this.http
      .get<BaseResponse<{ options?: unknown[] }>>(`${base()}/options`)
      .pipe(map((r) => (unwrapData(r).options ?? []).map(toServiceTargetOption)));
  }
}

import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toJobConfigBody, toJobConfigRow, toJobRunRow } from '../models/job-config.mapper';
import type {
  JobConfigInput,
  JobConfigRow,
  JobConfigSearchCriteria,
  JobRunRow,
  JobRunStatus,
} from '../models/job-config.model';

const base = () => `${environment.apiUrl.jobSchedulerAdminUrl}/job-configs`;
const one = (code: string) => `${base()}/${encodeURIComponent(code)}`;

interface JobConfigEnvelope {
  jobConfig?: unknown;
}
interface JobRunSearchCriteria {
  readonly page: number;
  readonly size: number;
  readonly status?: JobRunStatus | null;
}

@Injectable({ providedIn: 'root' })
export class JobConfigsApiService {
  private readonly http = inject(HttpClient);

  search(criteria: JobConfigSearchCriteria): Observable<Page<JobConfigRow>> {
    const params = toHttpParams({
      page: criteria.page,
      size: criteria.size,
      keyword: criteria.keyword?.trim(),
      enabled: criteria.enabled,
      lastStatus: criteria.lastStatus,
    });
    return this.http
      .get<BaseResponse<PageDto<unknown>>>(base(), { params })
      .pipe(map((response) => toPage(unwrapData(response), toJobConfigRow)));
  }

  get(code: string): Observable<JobConfigRow> {
    return this.http
      .get<BaseResponse<JobConfigEnvelope>>(one(code))
      .pipe(map((response) => toJobConfigRow(unwrapData(response).jobConfig)));
  }

  create(input: JobConfigInput): Observable<JobConfigRow> {
    return this.http
      .post<BaseResponse<JobConfigEnvelope>>(base(), toJobConfigBody(input))
      .pipe(map((response) => toJobConfigRow(unwrapData(response).jobConfig)));
  }

  update(code: string, input: JobConfigInput): Observable<JobConfigRow> {
    return this.http
      .put<BaseResponse<JobConfigEnvelope>>(one(code), toJobConfigBody(input))
      .pipe(map((response) => toJobConfigRow(unwrapData(response).jobConfig)));
  }

  remove(code: string): Observable<null> {
    return this.http.delete<null>(one(code));
  }

  setEnabled(code: string, enabled: boolean): Observable<JobConfigRow> {
    const action = enabled ? 'enable' : 'disable';
    return this.http
      .post<BaseResponse<JobConfigEnvelope>>(
        `${one(code)}/actions/${action}`,
        {},
        { headers: this.idempotencyHeaders() },
      )
      .pipe(map((response) => toJobConfigRow(unwrapData(response).jobConfig)));
  }

  runNow(code: string): Observable<unknown> {
    return this.http
      .post<BaseResponse<unknown>>(
        `${one(code)}/actions/run`,
        {},
        { headers: this.idempotencyHeaders() },
      )
      .pipe(map(unwrapData));
  }

  runs(code: string, criteria: JobRunSearchCriteria): Observable<Page<JobRunRow>> {
    const params = toHttpParams({
      page: criteria.page,
      size: criteria.size,
      status: criteria.status,
    });
    return this.http
      .get<BaseResponse<PageDto<unknown>>>(`${one(code)}/runs`, { params })
      .pipe(map((response) => toPage(unwrapData(response), toJobRunRow)));
  }

  private idempotencyHeaders(): HttpHeaders {
    return new HttpHeaders({ 'Idempotency-Key': crypto.randomUUID() });
  }
}

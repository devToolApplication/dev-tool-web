import type { AiJobTarget } from '../models/ai-job/ai-job-target';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toAiJob, toAiJobCall } from '../models/ai-job/ai-job.mapper';
import type { AiJob, AiJobCall, AiJobSearchCriteria } from '../models/ai-job/ai-job.model';
import type { AiJobType } from '../models/status';

const base = () => `${environment.apiUrl.tradeBotUrl}/ai-jobs`;

@Injectable({ providedIn: 'root' })
export class AiJobsApiService {
  private readonly http = inject(HttpClient);

  createJob(body: { type: AiJobType; target: AiJobTarget; note?: string | null }): Observable<AiJob> {
    return this.http.post<BaseResponse<never>>(base(), body).pipe(map((r) => toAiJob(unwrapData(r))));
  }

  searchJobs(c: AiJobSearchCriteria): Observable<Page<AiJob>> {
    return this.http
      .get<BaseResponse<PageDto<Record<string, unknown>>>>(base(), { params: toHttpParams(c) })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toAiJob(d as never))));
  }

  getJob(id: string): Observable<AiJob> {
    return this.http.get<BaseResponse<never>>(`${base()}/${encodeURIComponent(id)}`).pipe(map((r) => toAiJob(unwrapData(r))));
  }

  stopJob(id: string): Observable<AiJob> {
    return this.http.post<BaseResponse<never>>(`${base()}/${encodeURIComponent(id)}/stop`, {}).pipe(map((r) => toAiJob(unwrapData(r))));
  }

  listCalls(id: string, page = 0): Observable<Page<AiJobCall>> {
    return this.http
      .get<BaseResponse<PageDto<Record<string, unknown>>>>(`${base()}/${encodeURIComponent(id)}/log`, { params: toHttpParams({ page, size: 50 }) })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toAiJobCall(d as never))));
  }
}

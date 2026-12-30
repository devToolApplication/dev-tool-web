import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { WorkflowRunDto, WorkflowRunTimelineDto } from './workflow-run-history.dto';

const workflowRunsUrl = () => `${environment.apiUrl.adminAiGenerator}/workflow-runs`;

@Injectable({ providedIn: 'root' })
export class WorkflowRunHistoryApiService {
  private readonly http = inject(HttpClient);

  listRuns(businessKey: string): Observable<readonly WorkflowRunDto[]> {
    return this.http
      .get<BaseResponse<readonly WorkflowRunDto[]>>(workflowRunsUrl(), { params: { businessKey } })
      .pipe(map(unwrapData));
  }

  getTimeline(runId: string): Observable<WorkflowRunTimelineDto> {
    return this.http
      .get<BaseResponse<WorkflowRunTimelineDto>>(
        `${workflowRunsUrl()}/${encodeURIComponent(runId)}/timeline`,
      )
      .pipe(map(unwrapData));
  }
}

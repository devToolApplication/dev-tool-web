import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type {
  WorkflowRunDto,
  WorkflowRunTimelineDto,
  WorkflowTaskDto,
} from './workflow-run-history.dto';

const workflowRunsUrl = () => `${environment.apiUrl.adminAiGenerator}/workflow-runs`;
const novelUrl = (novelId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}`;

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

  getTask(runId: string, taskId: string): Observable<WorkflowTaskDto> {
    return this.http
      .get<BaseResponse<WorkflowTaskDto>>(
        `${workflowRunsUrl()}/${encodeURIComponent(runId)}/tasks/${encodeURIComponent(taskId)}`,
      )
      .pipe(map(unwrapData));
  }

  cancelRun(novelId: string, runId: string): Observable<void> {
    return this.http
      .post<BaseResponse<{ readonly runId: string }>>(
        `${novelUrl(novelId)}/workflow-runs/${encodeURIComponent(runId)}/cancel`,
        {},
      )
      .pipe(
        map(unwrapData),
        map(() => undefined),
      );
  }

  stopNovel(novelId: string): Observable<{ dequeued: number; cancelled: number; failed: number }> {
    return this.http
      .post<BaseResponse<{ dequeued: number; cancelled: number; failed: number }>>(
        `${novelUrl(novelId)}/stop`,
        {},
      )
      .pipe(map(unwrapData));
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type { TranslationRunKind } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import type { PipelineJob, PipelineStatus } from '../models/pipeline.model';

const novelsBase = () => `${environment.apiUrl.novelTranslateUrl}/novels`;
const pipelinesBase = () => `${environment.apiUrl.novelTranslateUrl}/translation-pipelines`;
const waitingUrl = (novelId: string, chapterId: string, action: 'retry' | 'stop') =>
  `${novelsBase()}/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}/waiting/${action}`;

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

function toPipelineJob(raw: unknown): PipelineJob {
  const d = dto(raw);
  return { workflow: str(d['workflow']) as PipelineJob['workflow'], status: str(d['status']) as PipelineJob['status'] };
}

function toPipelineStatus(raw: unknown): PipelineStatus {
  const d = dto(raw);
  const jobs = Array.isArray(d['jobs']) ? d['jobs'] : [];
  return { pipelineId: str(d['pipelineId']), jobs: jobs.map(toPipelineJob) };
}

@Injectable({ providedIn: 'root' })
export class TranslationPipelineApiService {
  private readonly http = inject(HttpClient);
  private readonly workflowRuns = inject(WorkflowRunHistoryApiService);

  /** Không có `pipelineId` khi chương còn chờ tới lượt. */
  translate(novelId: string, chapterId: string, confirm = false): Observable<{ pipelineId?: string }> {
    return this.http
      .post<BaseResponse<unknown>>(`${novelsBase()}/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}/translate`, confirm ? { confirm: true } : {})
      .pipe(map((r) => ({ pipelineId: str(dto(unwrapData(r))['pipelineId']) || undefined })));
  }

  retryWaiting(novelId: string, chapterId: string): Observable<void> {
    return this.http
      .post<BaseResponse<unknown>>(waitingUrl(novelId, chapterId, 'retry'), {})
      .pipe(map(() => undefined));
  }

  stopWaiting(novelId: string, chapterId: string): Observable<void> {
    return this.http
      .post<BaseResponse<unknown>>(waitingUrl(novelId, chapterId, 'stop'), {})
      .pipe(map(() => undefined));
  }

  runKinds(
    novelId: string,
    chapterId: string,
  ): Observable<readonly { runId: string; kind: TranslationRunKind }[]> {
    return this.http
      .get<BaseResponse<{ runId: string; kind: TranslationRunKind }[]>>(
        `${novelsBase()}/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}/workflow-runs`,
      )
      .pipe(map(unwrapData));
  }

  cancelRun(novelId: string, runId: string): Observable<void> {
    return this.workflowRuns.cancelRun(novelId, runId);
  }

  stopNovel(novelId: string): Observable<{ dequeued: number; cancelled: number; failed: number }> {
    return this.workflowRuns.stopNovel(novelId);
  }

  getStatus(pipelineId: string): Observable<PipelineStatus> {
    return this.http
      .get<BaseResponse<unknown>>(`${pipelinesBase()}/${encodeURIComponent(pipelineId)}`)
      .pipe(map((r) => toPipelineStatus(unwrapData(r))));
  }
}

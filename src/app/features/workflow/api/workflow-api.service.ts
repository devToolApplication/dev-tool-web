import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type {
  BlockDto,
  BlockModelsDto,
  FlowDetailDto,
  FlowSummaryDto,
  ModelRoleDto,
  PromptDto,
  PromptPreviewDto,
  PublishRequest,
  SavePromptRequest,
  SaveDraftRequest,
} from '../models/workflow.dto';
import { WorkflowApi } from './workflow-api';

const workflowsUrl = () => `${environment.apiUrl.adminAiGenerator}/workflows`;
const flowUrl = (key: string) => `${workflowsUrl()}/${encodeURIComponent(key)}`;

@Injectable({ providedIn: 'root' })
export class WorkflowApiService extends WorkflowApi {
  override readonly isDemo = false;
  private readonly http = inject(HttpClient);

  override listBlocks(service: string): Observable<readonly BlockDto[]> {
    return this.http
      .get<BaseResponse<readonly BlockDto[]>>(`${environment.apiUrl.adminAiGenerator}/workflow-blocks`, {
        params: { service },
      })
      .pipe(
        map(unwrapData),
        map((blocks) => blocks.map((block) => ({ ...block, variables: block.variables ?? [] }))),
      );
  }

  override listBlockModels(blockKey: string, service: string): Observable<BlockModelsDto> {
    return this.http
      .get<BaseResponse<BlockModelsDto>>(
        `${environment.apiUrl.adminAiGenerator}/workflow-blocks/${encodeURIComponent(blockKey)}/models`,
        { params: { service } },
      )
      .pipe(map(unwrapData));
  }

  override listFunctions(service: string): Observable<readonly string[]> {
    return this.http
      .get<BaseResponse<readonly string[]>>(`${environment.apiUrl.adminAiGenerator}/workflow-functions`, {
        params: { service },
      })
      .pipe(map(unwrapData));
  }

  override listModelRoles(): Observable<readonly ModelRoleDto[]> {
    return this.http
      .get<BaseResponse<readonly ModelRoleDto[]>>(`${environment.apiUrl.adminAiGenerator}/workflow-model-roles`)
      .pipe(map(unwrapData));
  }

  override listFlows(): Observable<readonly FlowSummaryDto[]> {
    return this.http.get<BaseResponse<readonly FlowSummaryDto[]>>(workflowsUrl()).pipe(map(unwrapData));
  }

  override getFlow(key: string): Observable<FlowDetailDto> {
    return this.http.get<BaseResponse<FlowDetailDto>>(flowUrl(key)).pipe(map(unwrapData));
  }

  override saveDraft(
    key: string,
    request: SaveDraftRequest,
  ): Observable<{ readonly revision: number }> {
    return this.http
      .put<BaseResponse<{ readonly revision: number }>>(`${flowUrl(key)}/draft`, request)
      .pipe(map(unwrapData));
  }

  override discardDraft(key: string): Observable<void> {
    return this.http.delete<BaseResponse<unknown>>(`${flowUrl(key)}/draft`).pipe(
      map((response) => {
        if (response.errorCode) {
          unwrapData(response);
        }
      }),
    );
  }

  override publishFlow(
    key: string,
    request: PublishRequest,
  ): Observable<{ readonly version: number }> {
    return this.http
      .post<BaseResponse<{ readonly version: number }>>(`${flowUrl(key)}/publish`, request)
      .pipe(map(unwrapData));
  }

  override getPrompt(key: string): Observable<PromptDto> {
    return this.http
      .get<BaseResponse<PromptDto>>(`${environment.apiUrl.adminAiGenerator}/workflow-prompts/${encodeURIComponent(key)}`)
      .pipe(map(unwrapData));
  }

  override savePrompt(key: string, request: SavePromptRequest): Observable<PromptDto> {
    return this.http
      .put<BaseResponse<PromptDto>>(
        `${environment.apiUrl.adminAiGenerator}/workflow-prompts/${encodeURIComponent(key)}`,
        request,
      )
      .pipe(map(unwrapData));
  }

  override previewPrompt(
    blockKey: string,
    service: string,
    drafts: Readonly<Record<string, string>>,
  ): Observable<PromptPreviewDto> {
    return this.http
      .post<BaseResponse<PromptPreviewDto>>(
        `${environment.apiUrl.adminAiGenerator}/workflow-blocks/${encodeURIComponent(blockKey)}/prompt-preview`,
        { drafts },
        { params: { service } },
      )
      .pipe(map(unwrapData));
  }
}

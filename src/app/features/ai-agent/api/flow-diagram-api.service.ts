import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { FlowOption, PublishedFlowDiagram } from '../models/token-usage.model';

interface WorkflowSummaryDto {
  readonly key: string;
  readonly name: string;
  readonly publishedVersion: number | null;
}

@Injectable({ providedIn: 'root' })
export class FlowDiagramApiService {
  private readonly http = inject(HttpClient);
  private readonly workflowsUrl = `${environment.apiUrl.adminAiGenerator}/workflows`;

  flows(): Observable<readonly FlowOption[]> {
    return this.http.get<BaseResponse<readonly WorkflowSummaryDto[]>>(this.workflowsUrl).pipe(
      map(unwrapData),
      map((workflows) =>
        workflows
          .filter((workflow): workflow is WorkflowSummaryDto & { readonly publishedVersion: number } =>
            workflow.publishedVersion !== null,
          )
          .map(({ key, name, publishedVersion }) => ({ key, name, publishedVersion })),
      ),
    );
  }

  diagram(key: string): Observable<PublishedFlowDiagram> {
    return this.http
      .get<BaseResponse<PublishedFlowDiagram>>(
        `${this.workflowsUrl}/${encodeURIComponent(key)}/published-diagram`,
      )
      .pipe(map(unwrapData));
  }
}

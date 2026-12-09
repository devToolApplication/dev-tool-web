import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { PreviewRequest, PreviewResult, Rule, RuleSearchCriteria, RuleVersion } from '../models/rule/rule.model';
import type { ValidationIssue } from '../models/setup/setup.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/rules`;

@Injectable({ providedIn: 'root' })
export class RulesApiService {
  private readonly http = inject(HttpClient);

  searchRules(c: RuleSearchCriteria): Observable<Page<Rule>> {
    return this.http.get<BaseResponse<PageDto<Rule>>>(base(), { params: toHttpParams(c) }).pipe(map((r) => toPage(unwrapData(r), (d) => d as Rule)));
  }

  getRule(code: string): Observable<Rule> {
    return this.http.get<BaseResponse<Rule>>(`${base()}/${encodeURIComponent(code)}`).pipe(map((r) => unwrapData(r)));
  }

  listRuleVersions(code: string): Observable<RuleVersion[]> {
    return this.http.get<BaseResponse<RuleVersion[]>>(`${base()}/${encodeURIComponent(code)}/versions`).pipe(map((r) => unwrapData(r)));
  }

  validateRule(spec: unknown): Observable<ValidationIssue[]> {
    return this.http.post<BaseResponse<{ errors: ValidationIssue[] }>>(`${base()}/validate`, { spec }).pipe(map((r) => unwrapData(r).errors));
  }

  createRule(spec: unknown): Observable<RuleVersion> {
    return this.http.post<BaseResponse<RuleVersion>>(base(), { spec }).pipe(map((r) => unwrapData(r)));
  }

  activateRule(code: string, version: number): Observable<RuleVersion> {
    return this.http.post<BaseResponse<RuleVersion>>(`${base()}/${encodeURIComponent(code)}/versions/${version}/activate`, {}).pipe(map((r) => unwrapData(r)));
  }

  previewRule(req: PreviewRequest): Observable<PreviewResult> {
    return this.http.post<BaseResponse<PreviewResult>>(`${base()}/preview`, req).pipe(map((r) => unwrapData(r)));
  }

  previewSetup(req: PreviewRequest): Observable<PreviewResult> {
    return this.http.post<BaseResponse<PreviewResult>>(`${environment.apiUrl.tradeBotUrl}/setups/preview`, req).pipe(map((r) => unwrapData(r)));
  }
}

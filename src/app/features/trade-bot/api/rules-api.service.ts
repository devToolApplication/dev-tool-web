import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, Observable, of, switchMap } from 'rxjs';
import { toRule, toRuleListItem } from '../models/rule/rule.mapper';
import { issuesFromError } from '../models/setup/validation.mapper';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { PreviewRequest, PreviewResult, Rule, RuleSearchCriteria, RuleVersion } from '../models/rule/rule.model';
import { dto, dtoList, numOr0 } from '../models/dto';
import { parsePreviewRef, toPreviewBody, toPreviewResult } from '../models/rule/preview.mapper';
import type { PreviewTarget } from '../models/rule/preview.mapper';
import type { ValidationIssue } from '../models/setup/setup.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/rules`;

/** Body BE bắt buộc khi kiểm tra hoặc lưu rule. */
export interface RuleBody {
  readonly code: string;
  readonly name: string;
  readonly description?: string;
  readonly concepts: readonly string[];
  readonly spec: unknown;
}

@Injectable({ providedIn: 'root' })
export class RulesApiService {
  private readonly http = inject(HttpClient);

  searchRules(c: RuleSearchCriteria): Observable<Page<Rule>> {
    return this.http.get<BaseResponse<PageDto<Rule>>>(base(), { params: toHttpParams(c) }).pipe(
      map((r) => toPage(unwrapData(r), (d) => toRuleListItem(dto(d)))),
    );
  }

  getRule(code: string): Observable<Rule> {
    // `RuleDetailResponse` không có spec/trạng thái, phải đọc thêm phiên bản mới nhất.
    const url = `${base()}/${encodeURIComponent(code)}`;
    return this.http.get<BaseResponse<unknown>>(url).pipe(
      switchMap((r) => {
        const detail = dto(unwrapData(r));
        const latest = dtoList(detail['versions']).reduce((m, v) => Math.max(m, numOr0(v['version'])), 0);
        return this.http.get<BaseResponse<unknown>>(`${url}/versions/${latest}`).pipe(map((v) => toRule(detail, dto(unwrapData(v)))));
      }),
    );
  }

  listRuleVersions(code: string): Observable<RuleVersion[]> {
    return this.http.get<BaseResponse<RuleVersion[]>>(`${base()}/${encodeURIComponent(code)}/versions`).pipe(map((r) => unwrapData(r)));
  }

  validateRule(body: RuleBody): Observable<ValidationIssue[]> {
    return this.http.post<BaseResponse<unknown>>(`${base()}/validate`, body).pipe(
      map((r): ValidationIssue[] => {
        unwrapData(r);
        return [];
      }),
      catchError((e: unknown) => of(issuesFromError(e))),
    );
  }

  /** Cùng `code` đã có thì BE tạo phiên bản mới. */
  createRuleWithMeta(body: RuleBody): Observable<RuleVersion> {
    return this.http.post<BaseResponse<RuleVersion>>(base(), body).pipe(map((r) => unwrapData(r)));
  }

  activateRule(code: string, version: number): Observable<RuleVersion> {
    return this.http.post<BaseResponse<RuleVersion>>(`${base()}/${encodeURIComponent(code)}/versions/${version}/activate`, {}).pipe(map((r) => unwrapData(r)));
  }

  previewRule(req: PreviewRequest): Observable<PreviewResult> {
    return this.latestVersion(req, 'rule').pipe(
      switchMap((v) => this.http.post<BaseResponse<unknown>>(`${base()}/preview`, toPreviewBody(req, 'rule', v))),
      map((r) => toPreviewResult(unwrapData(r))),
    );
  }

  previewSetup(req: PreviewRequest): Observable<PreviewResult> {
    return this.latestVersion(req, 'setup').pipe(
      switchMap((v) => this.http.post<BaseResponse<unknown>>(`${environment.apiUrl.tradeBotUrl}/setups/preview`, toPreviewBody(req, 'setup', v))),
      map((r) => toPreviewResult(unwrapData(r))),
    );
  }

  /** `ref` không kèm `@N` thì tra phiên bản mới nhất, vì BE bắt buộc có số phiên bản. */
  private latestVersion(req: PreviewRequest, target: PreviewTarget): Observable<number | null> {
    if (req.spec !== undefined && req.spec !== null) return of(null);
    const { code, version } = parsePreviewRef(req.ref ?? '');
    if (version !== null) return of(version);
    const url = target === 'setup' ? `${environment.apiUrl.tradeBotUrl}/setups/${encodeURIComponent(code)}` : `${base()}/${encodeURIComponent(code)}/versions`;
    return this.http.get<BaseResponse<unknown>>(url).pipe(
      map((r) => {
        const d = unwrapData(r);
        if (Array.isArray(d)) return d.reduce<number>((m, v) => Math.max(m, numOr0((v as Record<string, unknown>)['version'])), 0) || null;
        return numOr0((d as Record<string, unknown>)['latestVersion']) || null;
      }),
    );
  }
}

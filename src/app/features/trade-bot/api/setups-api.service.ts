import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toLiveVsBacktest, toSetupCounts, toSetupDetail, toSetupRow, toSetupVersion, toVersionDetail } from '../models/setup/setup.mapper';
import type {
  LiveVsBacktest,
  SetupCounts,
  SetupDetail,
  SetupRow,
  SetupSearchCriteria,
  SetupVersion,
  SetupCheck,
  ValidationIssue,
} from '../models/setup/setup.model';
import { toSetupCheck, issuesFromError } from '../models/setup/validation.mapper';

const base = () => environment.apiUrl.tradeBotUrl;

@Injectable({ providedIn: 'root' })
export class SetupsApiService {
  private readonly http = inject(HttpClient);

  /** API-001. */
  searchSetups(c: SetupSearchCriteria): Observable<Page<SetupRow>> {
    return this.http
      .get<BaseResponse<PageDto<Record<string, unknown>>>>(`${base()}/setups/summary`, { params: toHttpParams(c) })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toSetupRow(d as never))));
  }

  /** Số liệu của mọi setup, không theo bộ lọc hay trang. */
  getSetupCounts(): Observable<SetupCounts | null> {
    return this.http.get<BaseResponse<Record<string, unknown>>>(`${base()}/setups/summary/counts`).pipe(map((r) => toSetupCounts(unwrapData(r))));
  }

  getSetup(code: string): Observable<SetupDetail> {
    return this.http.get<BaseResponse<never>>(`${base()}/setups/${encodeURIComponent(code)}`).pipe(map((r) => toSetupDetail(unwrapData(r))));
  }

  listVersions(code: string): Observable<SetupVersion[]> {
    return this.http
      .get<BaseResponse<never[]>>(`${base()}/setups/${encodeURIComponent(code)}/versions`)
      .pipe(map((r) => unwrapData(r).map(toSetupVersion)));
  }

  getVersion(code: string, version: number): Observable<SetupDetail & { spec: Record<string, unknown> }> {
    return this.http
      .get<BaseResponse<never>>(`${base()}/setups/${encodeURIComponent(code)}/versions/${version}`)
      .pipe(map((r) => toVersionDetail(unwrapData(r))));
  }

  getLiveVsBacktest(code: string): Observable<LiveVsBacktest> {
    return this.http
      .get<BaseResponse<never>>(`${base()}/setups/${encodeURIComponent(code)}/live-vs-backtest`)
      .pipe(map((r) => toLiveVsBacktest(unwrapData(r))));
  }

  validateSetup(spec: unknown): Observable<ValidationIssue[]> {
    return this.checkSetup(spec).pipe(
      map((): ValidationIssue[] => []),
      catchError((e: unknown) => of(issuesFromError(e))),
    );
  }

  /** Kiểm tra spec: 200 → warmup/facts; 400 đi lên nguyên vẹn (đọc lỗi bằng `toValidationIssues`). */
  checkSetup(spec: unknown): Observable<SetupCheck> {
    return this.http.post<BaseResponse<unknown>>(`${base()}/setups/validate`, spec).pipe(map((r) => toSetupCheck(unwrapData(r))));
  }

  createSetup(spec: unknown): Observable<SetupVersion> {
    return this.http.post<BaseResponse<never>>(`${base()}/setups`, spec).pipe(map((r) => toSetupVersion(unwrapData(r))));
  }

  /** Hợp đồng spec §13.3: nằm dưới `/v1/setups/...`, không phải `/v1/admin`. Không gửi `approvedBy` (SEC-001). */
  approveVersion(code: string, version: number, body: { runId: string; reason: string }): Observable<SetupVersion> {
    return this.http
      .post<BaseResponse<never>>(`${base()}/setups/${encodeURIComponent(code)}/versions/${version}/approve`, body)
      .pipe(map((r) => toSetupVersion(unwrapData(r))));
  }

  disableSetup(code: string, body: { reason: string }): Observable<void> {
    return this.http.post<BaseResponse<unknown>>(`${base()}/setups/${encodeURIComponent(code)}/disable`, body).pipe(map(() => undefined));
  }
}

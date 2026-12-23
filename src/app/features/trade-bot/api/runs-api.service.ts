import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toLossAnalysis, toRun, toTrade, toTradeDetail } from '../models/run/run.mapper';
import type { LossAnalysis, Run, RunSearchCriteria, Trade, TradeDetail, TradeSearchCriteria } from '../models/run/run.model';

const base = () => environment.apiUrl.tradeBotUrl;
export const MAX_TRADE_PAGE_SIZE = 500;

@Injectable({ providedIn: 'root' })
export class RunsApiService {
  private readonly http = inject(HttpClient);

  getRun(runId: string): Observable<Run> {
    return this.http.get<BaseResponse<never>>(`${base()}/runs/${encodeURIComponent(runId)}`).pipe(map((r) => toRun(unwrapData(r))));
  }

  searchRuns(c: RunSearchCriteria): Observable<Page<Run>> {
    return this.http
      .get<BaseResponse<PageDto<Record<string, unknown>>>>(`${base()}/runs`, { params: toHttpParams(c) })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toRun(d as never))));
  }

  searchTrades(runId: string, c: TradeSearchCriteria): Observable<Page<Trade>> {
    const size = c.size === undefined ? undefined : Math.min(c.size, MAX_TRADE_PAGE_SIZE);
    return this.http
      .get<BaseResponse<PageDto<Record<string, unknown>>>>(`${base()}/runs/${encodeURIComponent(runId)}/trades`, {
        params: toHttpParams({ ...c, size }),
      })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toTrade(d as never))));
  }

  getTrade(runId: string, instrumentId: string, tradeNo: number): Observable<TradeDetail> {
    return this.http
      .get<BaseResponse<never>>(`${base()}/runs/${encodeURIComponent(runId)}/trades/${encodeURIComponent(instrumentId)}/${tradeNo}`)
      .pipe(map((r) => toTradeDetail(unwrapData(r))));
  }

  getLossAnalysis(runId: string, dims?: readonly string[]): Observable<LossAnalysis> {
    return this.http
      .get<BaseResponse<never>>(`${base()}/runs/${encodeURIComponent(runId)}/loss-analysis`, {
        params: toHttpParams({ dims: dims?.join(',') }),
      })
      .pipe(map((r) => toLossAnalysis(unwrapData(r))));
  }

  /** Nhận xét so sánh do AI viết cho hai run; chưa có thì BE trả 404, store xử lý. */
  getComparison(runA: string, runB: string): Observable<{ markdown: string }> {
    return this.http.get<BaseResponse<{ markdown: string }>>(`${base()}/comparisons`, { params: toHttpParams({ runA, runB }) }).pipe(
      map((r) => unwrapData(r)),
    );
  }

  createReport(runId: string): Observable<{ reportId: string }> {
    return this.http.post<BaseResponse<{ reportId: string }>>(`${base()}/runs/${encodeURIComponent(runId)}/report`, {}).pipe(map((r) => unwrapData(r)));
  }

  /** Tải qua HttpClient để kèm token; mở thẳng URL trên tab mới thì BE trả 401. */
  getReportHtml(reportId: string): Observable<string> {
    return this.http.get(`${base()}/reports/${encodeURIComponent(reportId)}.html`, { responseType: 'text' });
  }
}

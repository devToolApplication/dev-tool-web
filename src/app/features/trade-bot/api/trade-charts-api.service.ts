import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { ChartIndicators, RunChartOverlays, SignalMark, ZoneBand } from '../models/chart/chart.model';

export interface CandleDto {
  readonly t: number;
  readonly o: number;
  readonly h: number;
  readonly l: number;
  readonly c: number;
  readonly v?: number;
}

export interface TradeOverlays {
  readonly entryTime: number;
  readonly exitTime: number;
  readonly entryPrice: number;
  readonly exitPrice: number;
  readonly sl: number;
  readonly tp: number | null;
  /** Vùng tín hiệu (nếu có) để vẽ dải trên chart. */
  readonly zoneTop?: number | null;
  readonly zoneBottom?: number | null;
}

@Injectable({ providedIn: 'root' })
export class TradeChartsApiService {
  private readonly http = inject(HttpClient);

  getCandles(q: { instrumentId: string; tf: string; from: number; to: number }): Observable<CandleDto[]> {
    return this.http
      .get<BaseResponse<CandleDto[]>>(`${environment.apiUrl.tradeBotUrl}/candles`, { params: toHttpParams(q) })
      .pipe(map((r) => unwrapData(r)));
  }

  getTradeOverlays(runId: string, instrumentId: string, tradeNo: number): Observable<TradeOverlays> {
    return this.http
      .get<BaseResponse<TradeOverlays>>(
        `${environment.apiUrl.tradeBotUrl}/runs/${encodeURIComponent(runId)}/trades/${encodeURIComponent(instrumentId)}/${tradeNo}/overlays`,
      )
      .pipe(map((r) => unwrapData(r)));
  }

  getIndicators(q: { instrumentId: string; tf: string; from: number; to: number }): Observable<ChartIndicators> {
    return this.http
      .get<BaseResponse<ChartIndicators>>(`${environment.apiUrl.tradeBotUrl}/indicators`, { params: toHttpParams(q) })
      .pipe(map((r) => unwrapData(r)));
  }

  getRunOverlays(runId: string, instrumentId: string): Observable<RunChartOverlays> {
    return this.http
      .get<BaseResponse<RunChartOverlays>>(`${environment.apiUrl.tradeBotUrl}/runs/${encodeURIComponent(runId)}/chart-overlays`, { params: toHttpParams({ instrumentId }) })
      .pipe(map((r) => unwrapData(r)));
  }

  getSignalsOverlay(q: { instrumentId: string; from: number; to: number }): Observable<{ signals: SignalMark[]; zones: ZoneBand[] }> {
    return this.http
      .get<BaseResponse<{ signals: SignalMark[]; zones: ZoneBand[] }>>(`${environment.apiUrl.tradeBotUrl}/signals/overlay`, { params: toHttpParams(q) })
      .pipe(map((r) => unwrapData(r)));
  }
}

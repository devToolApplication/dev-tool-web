import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { CHART_INDICATOR_SPECS, toCandle, toIndicators, toIso, toRunOverlays, toSignalOverlay, toTradeOverlays } from '../models/chart/chart.mapper';
import { dtoList } from '../models/dto';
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

const charts = () => `${environment.apiUrl.tradeBotUrl}/charts`;

@Injectable({ providedIn: 'root' })
export class TradeChartsApiService {
  private readonly http = inject(HttpClient);

  getCandles(q: { instrumentId: string; tf: string; from: number; to: number }): Observable<CandleDto[]> {
    return this.http
      .get<BaseResponse<unknown[]>>(`${charts()}/candles`, { params: toHttpParams({ ...q, from: toIso(q.from), to: toIso(q.to) }) })
      .pipe(map((r) => dtoList(unwrapData(r)).map(toCandle)));
  }

  getTradeOverlays(runId: string, instrumentId: string, tradeNo: number): Observable<TradeOverlays> {
    return this.http
      .get<BaseResponse<unknown>>(
        `${environment.apiUrl.tradeBotUrl}/runs/${encodeURIComponent(runId)}/trades/${encodeURIComponent(instrumentId)}/${tradeNo}/overlays`,
      )
      .pipe(map((r) => toTradeOverlays(unwrapData(r))));
  }

  getIndicators(q: { instrumentId: string; tf: string; from: number; to: number }): Observable<ChartIndicators> {
    return this.http
      .get<BaseResponse<unknown[]>>(`${charts()}/indicators`, { params: toHttpParams({ ...q, from: toIso(q.from), to: toIso(q.to), specs: CHART_INDICATOR_SPECS }) })
      .pipe(map((r) => toIndicators(unwrapData(r))));
  }

  getRunOverlays(runId: string, instrumentId: string, from: number, to: number): Observable<RunChartOverlays> {
    return this.http
      .get<BaseResponse<unknown>>(`${charts()}/overlays`, { params: toHttpParams({ runId, instrumentId, from: toIso(from), to: toIso(to) }) })
      .pipe(map((r) => toRunOverlays(unwrapData(r))));
  }

  getSignalsOverlay(q: { instrumentId: string; from: number; to: number }): Observable<{ signals: SignalMark[]; zones: ZoneBand[] }> {
    return this.http
      .get<BaseResponse<unknown[]>>(`${charts()}/signals`, { params: toHttpParams({ ...q, from: toIso(q.from), to: toIso(q.to) }) })
      .pipe(map((r) => toSignalOverlay(unwrapData(r))));
  }
}

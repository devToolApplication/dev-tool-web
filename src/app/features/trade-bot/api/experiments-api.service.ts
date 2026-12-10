import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toExperiment, toExperimentDetail, toLeaderboardRow } from '../models/experiment/experiment.mapper';
import type { Experiment, ExperimentDetail, ExperimentSearchCriteria, LeaderboardRow } from '../models/experiment/experiment.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/experiments`;

@Injectable({ providedIn: 'root' })
export class ExperimentsApiService {
  private readonly http = inject(HttpClient);

  searchExperiments(c: ExperimentSearchCriteria): Observable<Page<Experiment>> {
    return this.http.get<BaseResponse<PageDto<Record<string, unknown>>>>(base(), { params: toHttpParams(c) }).pipe(map((r) => toPage(unwrapData(r), (d) => toExperiment(d))));
  }

  getExperiment(id: string): Observable<ExperimentDetail> {
    return this.http.get<BaseResponse<Record<string, unknown>>>(`${base()}/${encodeURIComponent(id)}`).pipe(map((r) => toExperimentDetail(unwrapData(r))));
  }

  getLeaderboard(id: string, q: { sort?: string; limit?: number } = {}): Observable<LeaderboardRow[]> {
    return this.http.get<BaseResponse<Record<string, unknown>[]>>(`${base()}/${encodeURIComponent(id)}/leaderboard`, { params: toHttpParams(q) }).pipe(map((r) => unwrapData(r).map(toLeaderboardRow)));
  }
}

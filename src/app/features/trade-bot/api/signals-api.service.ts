import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toLiveSummaryRow, toSignal, toSignalParams } from '../models/signal/signal.mapper';
import type { SignalDto } from '../models/signal/signal.dto';
import type { LiveSummaryRow, Signal, SignalSearchCriteria } from '../models/signal/signal.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/signals`;

@Injectable({ providedIn: 'root' })
export class SignalsApiService {
  private readonly http = inject(HttpClient);

  searchSignals(c: SignalSearchCriteria): Observable<Page<Signal>> {
    const statuses = c.status?.split(',');
    return this.http.get<BaseResponse<PageDto<SignalDto>>>(base(), { params: toHttpParams(toSignalParams(c)) }).pipe(
      map((r) => {
        const page = toPage(unwrapData(r), (d) => toSignal(d));
        // `status=ENTERED` của BE gồm cả lệnh đã đóng nên lọc thêm theo trạng thái suy ra ở web.
        return { ...page, items: page.items.filter((s) => !statuses || statuses.includes(s.status)) };
      }),
    );
  }

  getSignal(id: string): Observable<Signal> {
    return this.http.get<BaseResponse<SignalDto>>(`${base()}/${encodeURIComponent(id)}`).pipe(map((r) => toSignal(unwrapData(r))));
  }

  getLiveSummary(days = 30): Observable<LiveSummaryRow[]> {
    return this.http.get<BaseResponse<Record<string, unknown>[]>>(`${base()}/live-summary`, { params: toHttpParams({ days }) }).pipe(map((r) => unwrapData(r).map(toLiveSummaryRow)));
  }
}

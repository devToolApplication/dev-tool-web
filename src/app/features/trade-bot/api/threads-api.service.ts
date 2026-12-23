import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toThread, toThreadCounts, toWireAnchor } from '../models/thread/thread.mapper';
import type { Anchor, Thread, ThreadCounts, ThreadSearchCriteria } from '../models/thread/thread.model';

const base = () => `${environment.apiUrl.tradeBotUrl}/threads`;

@Injectable({ providedIn: 'root' })
export class ThreadsApiService {
  private readonly http = inject(HttpClient);

  searchThreads(c: ThreadSearchCriteria): Observable<Page<Thread, ThreadCounts>> {
    // BE chưa lọc theo số ngày nên lọc trên trang nhận được.
    const { days, ...query } = c;
    const since = days ? Date.now() - days * 86_400_000 : null;
    return this.http.get<BaseResponse<PageDto<Record<string, unknown>, Record<string, unknown>>>>(base(), { params: toHttpParams(query) }).pipe(
      map((r) => {
        const dto = unwrapData(r);
        const page = toPage(dto, (d) => toThread(d as never));
        const items = since === null ? page.items : page.items.filter((t) => Date.parse(t.updatedAt) >= since);
        return { ...page, items, counts: toThreadCounts(dto.counts as never) } as Page<Thread, ThreadCounts>;
      }),
    );
  }

  getThread(id: string): Observable<Thread> {
    return this.http.get<BaseResponse<never>>(`${base()}/${encodeURIComponent(id)}`).pipe(map((r) => toThread(unwrapData(r))));
  }

  /** Không gửi tác giả: server lấy từ token (SEC-001). */
  createThread({ runId, anchor, body }: { runId: string; anchor: Anchor; body: string }): Observable<Thread> {
    return this.http.post<BaseResponse<never>>(base(), { runId, anchor: toWireAnchor(anchor, runId), body }).pipe(map((r) => toThread(unwrapData(r))));
  }

  replyThread(id: string, body: string): Observable<Thread> {
    return this.http.post<BaseResponse<never>>(`${base()}/${encodeURIComponent(id)}/messages`, { body }).pipe(map((r) => toThread(unwrapData(r))));
  }

  resolveThread(id: string, conclusion: string): Observable<Thread> {
    return this.http.post<BaseResponse<never>>(`${base()}/${encodeURIComponent(id)}/resolve`, { conclusion }).pipe(map((r) => toThread(unwrapData(r))));
  }

  reopenThread(id: string): Observable<Thread> {
    return this.http.post<BaseResponse<never>>(`${base()}/${encodeURIComponent(id)}/reopen`, {}).pipe(map((r) => toThread(unwrapData(r))));
  }
}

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

  searchThreads(c: ThreadSearchCriteria): Observable<Page<Thread>> {
    return this.http
      .get<BaseResponse<PageDto<Record<string, unknown>>>>(base(), { params: toHttpParams(c) })
      .pipe(map((r) => toPage(unwrapData(r), (d) => toThread(d as never))));
  }

  /** Số luồng theo từng trạng thái, cùng bộ lọc với danh sách (trừ trạng thái). */
  getThreadCounts(c: Pick<ThreadSearchCriteria, 'setupCode' | 'runId' | 'days'>): Observable<ThreadCounts | null> {
    return this.http
      .get<BaseResponse<Record<string, unknown>>>(`${base()}/counts`, { params: toHttpParams(c) })
      .pipe(map((r) => toThreadCounts(unwrapData(r))));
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

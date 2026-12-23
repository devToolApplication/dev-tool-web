import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { toPage } from '@core/http/base-response.model';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toChapterStatusRow } from '../models/chapter-status.mapper';
import { toStateCounts } from '../models/novel.mapper';
import type { ChapterFilter, ChapterStatusRow, StateCounts } from '../models/novel.model';

const url = (novelId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/chapter-status`;

@Injectable({ providedIn: 'root' })
export class ChapterStatusApiService {
  private readonly http = inject(HttpClient);

  list(
    novelId: string,
    page: number,
    size: number,
    status: ChapterFilter | null,
    /** Bỏ các chương đã nằm trong hàng đợi. */
    excludeQueued = false,
  ): Observable<Page<ChapterStatusRow, StateCounts>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) params = params.set('status', status);
    if (excludeQueued) params = params.set('queued', false);
    return this.http.get<BaseResponse<PageDto<unknown, unknown>>>(url(novelId), { params }).pipe(
      map((r) => {
        const data = unwrapData(r);
        return { ...toPage(data, toChapterStatusRow), counts: toStateCounts(data.counts) };
      }),
    );
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toChapterReading } from '../models/reading.mapper';
import type { ChapterReading } from '../models/reading.model';

const url = (novelId: string, chapterId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}/reading`;

@Injectable({ providedIn: 'root' })
export class ReadingApiService {
  private readonly http = inject(HttpClient);

  get(novelId: string, chapterId: string): Observable<ChapterReading> {
    return this.http.get<BaseResponse<unknown>>(url(novelId, chapterId)).pipe(map((r) => toChapterReading(unwrapData(r))));
  }
}

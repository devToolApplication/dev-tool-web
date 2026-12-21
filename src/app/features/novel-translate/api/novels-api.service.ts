import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toChapterBody, toChapterRow, toNovelBody, toNovelRow } from '../models/novel.mapper';
import type { ChapterInput, ChapterRow, NovelInput, NovelRow } from '../models/novel.model';

const base = () => `${environment.apiUrl.novelTranslateUrl}/novels`;
const one = (id: string) => `${base()}/${encodeURIComponent(id)}`;
const chapters = (novelId: string) => `${one(novelId)}/chapters`;

@Injectable({ providedIn: 'root' })
export class NovelsApiService {
  private readonly http = inject(HttpClient);

  list(): Observable<NovelRow[]> {
    return this.http.get<BaseResponse<unknown[]>>(base()).pipe(map((r) => unwrapData(r).map(toNovelRow)));
  }

  get(id: string): Observable<NovelRow> {
    return this.http.get<BaseResponse<unknown>>(one(id)).pipe(map((r) => toNovelRow(unwrapData(r))));
  }

  create(input: NovelInput): Observable<NovelRow> {
    return this.http.post<BaseResponse<unknown>>(base(), toNovelBody(input)).pipe(map((r) => toNovelRow(unwrapData(r))));
  }

  listChapters(novelId: string): Observable<ChapterRow[]> {
    return this.http
      .get<BaseResponse<unknown[]>>(chapters(novelId))
      .pipe(map((r) => unwrapData(r).map((d) => toChapterRow(d, novelId))));
  }

  createChapter(novelId: string, input: ChapterInput): Observable<ChapterRow> {
    return this.http
      .post<BaseResponse<unknown>>(chapters(novelId), toChapterBody(input))
      .pipe(map((r) => toChapterRow(unwrapData(r), novelId)));
  }
}

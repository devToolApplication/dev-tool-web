import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toSourceBookDetail, toSourceBookRow } from '../models/source-book.mapper';
import type { SourceBookDetail, SourceBookRow } from '../models/source-book.model';
import { NovelsApiService } from './novels-api.service';

const base = () => `${environment.apiUrl.novelTranslateUrl}/source/piaotia`;
const novelsBase = () => `${environment.apiUrl.novelTranslateUrl}/novels`;

export interface SourceBrowseParams {
  readonly genre?: number;
  readonly status?: 'ongoing' | 'completed';
  readonly sort?: string;
  readonly page?: number;
}

export interface SourceAttachInput {
  readonly bookPath: string;
  readonly originalTitle: string;
  readonly translatedTitle: string;
  readonly author?: string;
  readonly category?: string;
  readonly intro?: string;
}

function withDefined(params: Record<string, string | number | undefined>): HttpParams {
  let httpParams = new HttpParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      httpParams = httpParams.set(key, value);
    }
  }
  return httpParams;
}

@Injectable({ providedIn: 'root' })
export class SourceDiscoveryApiService {
  private readonly http = inject(HttpClient);
  private readonly novelsApi = inject(NovelsApiService);

  search(type: 'title' | 'author', keyword: string, page = 1): Observable<SourceBookRow[]> {
    const params = withDefined({ type, keyword, page });
    return this.http
      .get<BaseResponse<unknown[]>>(`${base()}/search`, { params })
      .pipe(map((r) => unwrapData(r).map(toSourceBookRow)));
  }

  browse(params: SourceBrowseParams): Observable<SourceBookRow[]> {
    const httpParams = withDefined({
      genre: params.genre,
      status: params.status,
      sort: params.sort,
      page: params.page,
    });
    return this.http
      .get<BaseResponse<unknown[]>>(`${base()}/browse`, { params: httpParams })
      .pipe(map((r) => unwrapData(r).map(toSourceBookRow)));
  }

  detail(bookPath: string): Observable<SourceBookDetail> {
    const path = bookPath.split('/').map(encodeURIComponent).join('/');
    return this.http
      .get<BaseResponse<unknown>>(`${base()}/books/${path}`)
      .pipe(map((r) => toSourceBookDetail(unwrapData(r))));
  }

  attach(novelId: string | null, input: SourceAttachInput): Observable<{ novelId: string }> {
    if (novelId) {
      return this.attachTo(novelId, input);
    }
    return this.novelsApi
      .create({
        title: input.translatedTitle,
        sourceLanguage: 'zh-CN',
        targetLanguage: 'vi',
        genre: '',
      })
      .pipe(switchMap((novel) => this.attachTo(novel.id, input)));
  }

  private attachTo(novelId: string, input: SourceAttachInput): Observable<{ novelId: string }> {
    return this.http
      .post<BaseResponse<unknown>>(`${novelsBase()}/${encodeURIComponent(novelId)}/source`, {
        bookPath: input.bookPath,
        originalTitle: input.originalTitle,
        ...(input.category !== undefined
          ? { author: input.author, category: input.category, intro: input.intro }
          : {}),
      })
      .pipe(map(() => ({ novelId })));
  }
}

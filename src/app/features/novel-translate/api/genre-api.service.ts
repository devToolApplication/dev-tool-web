import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';

export interface Genre {
  readonly id: string;
  readonly name: string;
}

const root = () => environment.apiUrl.novelTranslateUrl;
const novelUrl = (novelId: string) => `${root()}/novels/${encodeURIComponent(novelId)}`;
const done = map(() => undefined);

/** Danh sách thể loại dùng chung và thể loại của từng truyện. */
@Injectable({ providedIn: 'root' })
export class GenreApiService {
  private readonly http = inject(HttpClient);

  list(): Observable<Genre[]> {
    return this.http.get<BaseResponse<Genre[]>>(`${root()}/genres`).pipe(map((r) => unwrapData(r)));
  }

  ofNovel(novelId: string): Observable<string[]> {
    return this.http
      .get<BaseResponse<{ genreIds?: string[] }>>(novelUrl(novelId))
      .pipe(map((r) => unwrapData(r).genreIds ?? []));
  }

  create(name: string): Observable<void> {
    return this.http.post(`${root()}/genres`, { name }).pipe(done);
  }

  remove(id: string): Observable<void> {
    return this.http.delete(`${root()}/genres/${encodeURIComponent(id)}`).pipe(done);
  }

  /** `baseGenreIds`: danh sách lúc mở trang, để không gỡ nhầm thể loại được thêm sau đó. */
  assign(novelId: string, genreIds: readonly string[], baseGenreIds: readonly string[]): Observable<void> {
    return this.http.put(`${novelUrl(novelId)}/genres`, { genreIds, baseGenreIds }).pipe(done);
  }
}

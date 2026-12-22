import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';

export interface NovelRule {
  readonly id: string;
  readonly text: string;
  /** Đoạn được bôi khi ghi chú, nếu quy tắc sinh ra từ ghi chú. */
  readonly sourceQuote?: string;
}

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/rules`;
const one = (novelId: string, id: string) => `${base(novelId)}/${encodeURIComponent(id)}`;
const done = map(() => undefined);

@Injectable({ providedIn: 'root' })
export class RulesApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string): Observable<NovelRule[]> {
    return this.http.get<BaseResponse<NovelRule[]>>(base(novelId)).pipe(map((r) => unwrapData(r)));
  }

  create(novelId: string, text: string): Observable<void> {
    return this.http.post(base(novelId), { text }).pipe(done);
  }

  update(novelId: string, id: string, text: string): Observable<void> {
    return this.http.patch(one(novelId, id), { text }).pipe(done);
  }

  remove(novelId: string, id: string): Observable<void> {
    return this.http.delete(one(novelId, id)).pipe(done);
  }
}

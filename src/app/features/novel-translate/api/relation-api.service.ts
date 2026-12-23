import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { ContextAuthor } from './style-guide-api.service';

/** Giá trị cố định của backend; hiển thị nguyên văn. */
export const RELATION_TYPES = [
  'gia đình', 'người yêu', 'bạn bè', 'đồng minh', 'thầy trò', 'cấp trên - cấp dưới',
  'giao dịch', 'đối thủ', 'kẻ thù', 'người lạ', 'khác',
] as const;

export interface RelationInput {
  readonly characterA: string;
  readonly characterB: string;
  readonly type: string;
  readonly note: string;
  readonly fromChapter: number;
}

export interface RelationRow extends RelationInput {
  readonly id: string;
  readonly characterAName: string;
  readonly characterBName: string;
  readonly by: ContextAuthor;
}

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/relations`;
const one = (novelId: string, id: string) => `${base(novelId)}/${encodeURIComponent(id)}`;
const done = map(() => undefined);

@Injectable({ providedIn: 'root' })
export class RelationApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string): Observable<RelationRow[]> {
    return this.http.get<BaseResponse<RelationRow[]>>(base(novelId)).pipe(map((r) => unwrapData(r)));
  }

  create(novelId: string, row: RelationInput): Observable<void> {
    return this.http.post(base(novelId), row).pipe(done);
  }

  update(novelId: string, id: string, row: RelationInput): Observable<void> {
    return this.http.patch(one(novelId, id), row).pipe(done);
  }

  remove(novelId: string, id: string): Observable<void> {
    return this.http.delete(one(novelId, id)).pipe(done);
  }
}

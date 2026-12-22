import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';

export interface MemoryFactRow {
  readonly id: string;
  readonly field: string;
  readonly value: unknown;
  readonly chapter: number;
  readonly evidenceRef: string;
  readonly status: string;
  readonly humanEdited: boolean;
}

export interface MemoryEntity {
  readonly entityId: string;
  readonly facts: readonly MemoryFactRow[];
}

export interface FactPage {
  readonly entities: readonly MemoryEntity[];
  readonly totalElements: number;
}

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/memory-facts`;
const one = (novelId: string, id: string) => `${base(novelId)}/${encodeURIComponent(id)}`;
const done = map(() => undefined);

/** Thông tin AI đã ghi nhớ về một truyện, nhóm theo đối tượng. */
@Injectable({ providedIn: 'root' })
export class MemoryApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string, page: number, size: number, q: string): Observable<FactPage> {
    const params = new HttpParams().set('page', page).set('size', size).set('q', q);
    return this.http
      .get<BaseResponse<{ data: MemoryEntity[]; metadata: { totalElements: number } }>>(`${base(novelId)}/entities`, { params })
      .pipe(
        map((r) => {
          const { data, metadata } = unwrapData(r);
          return { entities: data, totalElements: metadata.totalElements };
        }),
      );
  }

  update(novelId: string, id: string, value: string): Observable<void> {
    return this.http.patch(one(novelId, id), { value }).pipe(done);
  }

  remove(novelId: string, id: string): Observable<void> {
    return this.http.delete(one(novelId, id)).pipe(done);
  }
}

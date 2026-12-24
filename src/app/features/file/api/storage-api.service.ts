import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { toPage } from '@core/http/base-response.model';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { Storage, StorageRequest } from '../models/storage.model';

const base = () => `${environment.apiUrl.fileServiceUrl}/admin/upload-storages`;
const one = (id: string) => `${base()}/${encodeURIComponent(id)}`;

@Injectable({ providedIn: 'root' })
export class StorageApiService {
  private readonly http = inject(HttpClient);

  search(criteria: { page: number; size: number }): Observable<Page<Storage>> {
    return this.http
      .get<BaseResponse<PageDto<Storage>>>(base(), { params: toHttpParams(criteria) })
      .pipe(map((r) => toPage(unwrapData(r), (s: Storage) => s)));
  }

  create(request: StorageRequest): Observable<unknown> {
    return this.http.post<unknown>(base(), request);
  }

  update(id: string, request: StorageRequest): Observable<unknown> {
    return this.http.put<unknown>(one(id), request);
  }

  remove(id: string): Observable<unknown> {
    return this.http.delete<unknown>(one(id));
  }
}

import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { toPage } from '@core/http/base-response.model';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import { toStoredFile } from '../models/file.mapper';
import type { FileDto, FileSearchCriteria, StoredFile } from '../models/file.model';

const root = () => environment.apiUrl.fileServiceUrl;
const admin = () => `${root()}/admin/upload-files`;

export interface UploadProgress {
  readonly percent: number;
  readonly done: boolean;
}

@Injectable({ providedIn: 'root' })
export class FileApiService {
  private readonly http = inject(HttpClient);

  search(criteria: FileSearchCriteria): Observable<Page<StoredFile>> {
    return this.http
      .get<BaseResponse<PageDto<FileDto>>>(admin(), { params: toHttpParams(criteria) })
      .pipe(map((r) => toPage(unwrapData(r), toStoredFile)));
  }

  remove(id: string): Observable<unknown> {
    return this.http.delete<unknown>(`${admin()}/${encodeURIComponent(id)}`);
  }

  upload(file: File, storageId: string | null): Observable<UploadProgress> {
    const body = new FormData();
    body.append('file', file);
    body.append('metadata', JSON.stringify({ fileName: file.name }));
    return this.http
      .post(`${root()}/upload`, body, {
        params: toHttpParams({ storageId }),
        observe: 'events',
        reportProgress: true,
      })
      .pipe(
        filter((e) => e.type === HttpEventType.UploadProgress || e.type === HttpEventType.Response),
        map((e) =>
          e.type === HttpEventType.UploadProgress
            ? { percent: e.total ? Math.round((e.loaded / e.total) * 100) : 0, done: false }
            : { percent: 100, done: true },
        ),
      );
  }

  /** Tải qua HttpClient để kèm token. */
  download(id: string): Observable<Blob> {
    return this.http.get(`${root()}/download/${encodeURIComponent(id)}`, { responseType: 'blob' });
  }

  /** Link công khai: ai có link đều xem được. */
  publicUrl(id: string): string {
    return `${root()}/public/files/view/${encodeURIComponent(id)}`;
  }
}

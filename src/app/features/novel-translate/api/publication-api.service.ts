import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toPublicationView, toPublishResult } from '../models/publication.mapper';
import type {
  PublicationRequest,
  PublicationView,
  PublicationViewDto,
  PublishResult,
  PublishResultDto,
} from '../models/publication.model';

const novelUrl = (novelId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}`;
const done = map(() => undefined);

/** Đăng truyện đã dịch lên web đọc và gỡ xuống. */
@Injectable({ providedIn: 'root' })
export class PublicationApiService {
  private readonly http = inject(HttpClient);

  get(novelId: string): Observable<PublicationView> {
    return this.http
      .get<BaseResponse<PublicationViewDto>>(`${novelUrl(novelId)}/publication`)
      .pipe(map((r) => toPublicationView(unwrapData(r))));
  }

  save(novelId: string, request: PublicationRequest): Observable<void> {
    return this.http.put(`${novelUrl(novelId)}/publication`, request).pipe(done);
  }

  publish(novelId: string): Observable<PublishResult> {
    return this.http
      .post<BaseResponse<PublishResultDto>>(`${novelUrl(novelId)}/publish`, {})
      .pipe(map((r) => toPublishResult(unwrapData(r))));
  }

  unpublish(novelId: string): Observable<void> {
    return this.http.delete(`${novelUrl(novelId)}/publish`).pipe(done);
  }
}

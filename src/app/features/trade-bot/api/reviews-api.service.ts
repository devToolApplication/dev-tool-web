import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toReview } from '../models/review/review.mapper';
import type { Review } from '../models/review/review.model';

@Injectable({ providedIn: 'root' })
export class ReviewsApiService {
  private readonly http = inject(HttpClient);

  /** Mới nhất trước. */
  listReviews(runId: string): Observable<Review[]> {
    return this.http
      .get<BaseResponse<never[]>>(`${environment.apiUrl.tradeBotUrl}/runs/${encodeURIComponent(runId)}/reviews`)
      .pipe(map((r) => unwrapData(r).map(toReview).sort((a, b) => b.version - a.version)));
  }
}

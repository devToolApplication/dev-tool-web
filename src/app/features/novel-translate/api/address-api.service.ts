import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { ContextAuthor } from './style-guide-api.service';

export interface AddressInput {
  readonly speaker: string;
  /** Rỗng: lời kể. */
  readonly listener: string;
  readonly selfTerm: string;
  readonly addressTerm: string;
  readonly fromChapter: number;
}

export interface AddressRow extends AddressInput {
  readonly id: string;
  readonly speakerName: string;
  readonly listenerName: string;
  readonly by: ContextAuthor;
}

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/address-rules`;
const one = (novelId: string, id: string) => `${base(novelId)}/${encodeURIComponent(id)}`;
const done = map(() => undefined);

@Injectable({ providedIn: 'root' })
export class AddressApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string): Observable<AddressRow[]> {
    return this.http.get<BaseResponse<AddressRow[]>>(base(novelId)).pipe(map((r) => unwrapData(r)));
  }

  create(novelId: string, row: AddressInput): Observable<void> {
    return this.http.post(base(novelId), row).pipe(done);
  }

  update(novelId: string, id: string, row: AddressInput): Observable<void> {
    return this.http.patch(one(novelId, id), row).pipe(done);
  }

  remove(novelId: string, id: string): Observable<void> {
    return this.http.delete(one(novelId, id)).pipe(done);
  }
}

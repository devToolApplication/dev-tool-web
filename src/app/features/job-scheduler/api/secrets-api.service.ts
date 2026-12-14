import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';

export interface SecretOption {
  readonly code: string;
  readonly name: string;
  readonly type: string;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Chỉ đọc danh sách secret để chọn; giá trị secret không bao giờ về web. */
@Injectable({ providedIn: 'root' })
export class SecretsApiService {
  private readonly http = inject(HttpClient);

  options(): Observable<SecretOption[]> {
    return this.http
      .get<BaseResponse<{ options?: Record<string, unknown>[] }>>(`${environment.apiUrl.jobSchedulerAdminUrl}/secrets/options`)
      .pipe(map((r) => (unwrapData(r).options ?? []).map((o) => ({ code: str(o?.['code']), name: str(o?.['name']), type: str(o?.['type']) }))));
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { toPage } from '@core/http/base-response.model';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type { Secret, SecretRequest, SecretSearchCriteria, TtsKey } from '../models/secret.model';

const base = () => `${environment.apiUrl.adminAiGenerator}/ai-agent-secrets`;
const one = (id: string) => `${base()}/${encodeURIComponent(id)}`;

@Injectable({ providedIn: 'root' })
export class SecretApiService {
  private readonly http = inject(HttpClient);

  search(criteria: SecretSearchCriteria): Observable<Page<Secret>> {
    return this.http
      .get<BaseResponse<PageDto<Secret>>>(base(), { params: toHttpParams(criteria) })
      .pipe(map((response) => toPage(unwrapData(response), (secret) => secret)));
  }

  categories(): Observable<string[]> {
    return this.http
      .get<BaseResponse<string[]>>(`${base()}/categories`)
      .pipe(map((response) => unwrapData(response)));
  }

  ttsKeys(): Observable<TtsKey[]> {
    return this.http
      .get<BaseResponse<TtsKey[]>>(`${environment.apiUrl.adminAiGenerator}/tts-keys`)
      .pipe(map((response) => unwrapData(response)));
  }

  create(request: SecretRequest): Observable<unknown> {
    return this.http.post<unknown>(base(), request);
  }

  update(id: string, request: SecretRequest): Observable<unknown> {
    return this.http.put<unknown>(one(id), request);
  }

  remove(id: string): Observable<unknown> {
    return this.http.delete<unknown>(one(id));
  }
}

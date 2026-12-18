import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse, Page, PageDto } from '@core/http/base-response.model';
import { toPage } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { toHttpParams } from '@core/http/http-params';
import type {
  CredentialDetailDto,
  CredentialNoteDto,
  CredentialPasswordDto,
  CredentialSummaryDto,
  CredentialTotpDto,
} from '../models/credential.dto';
import {
  toCreateBody,
  toCredentialDetail,
  toCredentialSummary,
  toTotpCode,
  toUpdateBody,
} from '../models/credential.mapper';
import type {
  CredentialDetail,
  CredentialInput,
  CredentialSearchCriteria,
  CredentialSummary,
  TotpCode,
} from '../models/credential.model';

const base = () => `${environment.apiUrl.toolMcrsAdminUrl}/credentials`;
const one = (id: string) => `${base()}/${encodeURIComponent(id)}`;

@Injectable({ providedIn: 'root' })
export class CredentialsApiService {
  private readonly http = inject(HttpClient);

  search(criteria: CredentialSearchCriteria): Observable<Page<CredentialSummary>> {
    const params = toHttpParams({ q: criteria.q?.trim(), page: criteria.page, size: criteria.size });
    return this.http
      .get<BaseResponse<PageDto<CredentialSummaryDto>>>(base(), { params })
      .pipe(map((r) => toPage(unwrapData(r), toCredentialSummary)));
  }

  get(id: string): Observable<CredentialDetail> {
    return this.http
      .get<BaseResponse<CredentialDetailDto>>(one(id))
      .pipe(map((r) => toCredentialDetail(unwrapData(r))));
  }

  create(input: CredentialInput): Observable<CredentialDetail> {
    return this.http
      .post<BaseResponse<CredentialDetailDto>>(base(), toCreateBody(input))
      .pipe(map((r) => toCredentialDetail(unwrapData(r))));
  }

  update(id: string, input: CredentialInput, version: number): Observable<CredentialDetail> {
    return this.http
      .put<BaseResponse<CredentialDetailDto>>(one(id), toUpdateBody(input, version))
      .pipe(map((r) => toCredentialDetail(unwrapData(r))));
  }

  remove(id: string): Observable<unknown> {
    return this.http.delete<unknown>(one(id));
  }

  getPassword(id: string): Observable<string> {
    return this.http
      .get<BaseResponse<CredentialPasswordDto>>(`${one(id)}/password`)
      .pipe(map((r) => unwrapData(r).password));
  }

  getNote(id: string): Observable<string> {
    return this.http
      .get<BaseResponse<CredentialNoteDto>>(`${one(id)}/note`)
      .pipe(map((r) => unwrapData(r).note));
  }

  getTotp(id: string): Observable<TotpCode> {
    return this.http
      .get<BaseResponse<CredentialTotpDto>>(`${one(id)}/totp`)
      .pipe(map((r) => toTotpCode(unwrapData(r))));
  }
}

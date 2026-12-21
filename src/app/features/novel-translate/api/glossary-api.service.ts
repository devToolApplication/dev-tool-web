import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type { GlossaryEntryRow, GlossaryEntryStatus } from '../models/glossary-entry.model';

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/glossary`;
const one = (novelId: string, id: string) => `${base(novelId)}/${encodeURIComponent(id)}`;

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

function toGlossaryEntryRow(raw: unknown): GlossaryEntryRow {
  const d = dto(raw);
  return {
    id: str(d['id']),
    original: str(d['original']),
    translated: str(d['translated']),
    status: str(d['status'], 'PROPOSED') as GlossaryEntryStatus,
  };
}

@Injectable({ providedIn: 'root' })
export class GlossaryApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string): Observable<GlossaryEntryRow[]> {
    return this.http.get<BaseResponse<unknown[]>>(base(novelId)).pipe(map((r) => unwrapData(r).map(toGlossaryEntryRow)));
  }

  update(novelId: string, id: string, translated: string): Observable<GlossaryEntryRow> {
    return this.http
      .put<BaseResponse<unknown>>(one(novelId, id), { translated })
      .pipe(map((r) => toGlossaryEntryRow(unwrapData(r))));
  }

  approve(novelId: string, id: string): Observable<GlossaryEntryRow> {
    return this.http
      .post<BaseResponse<unknown>>(`${one(novelId, id)}/actions/approve`, {})
      .pipe(map((r) => toGlossaryEntryRow(unwrapData(r))));
  }
}

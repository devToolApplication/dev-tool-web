import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import type {
  GlossaryChangeAction,
  GlossaryChangeRow,
  GlossaryChangeSource,
  GlossaryEntryRow,
  GlossaryEntryStatus,
  GlossaryTermFields,
} from '../models/glossary-entry.model';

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
    aliases: Array.isArray(d['aliases']) ? d['aliases'].filter((a): a is string => typeof a === 'string') : [],
    type: str(d['type']) || 'term',
    status: str(d['status'], 'PROPOSED') as GlossaryEntryStatus,
  };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

function toTermFields(raw: unknown): GlossaryTermFields {
  const d = dto(raw);
  return {
    ...(typeof d['translated'] === 'string' && { translated: d['translated'] }),
    ...(Array.isArray(d['aliases']) && { aliases: strings(d['aliases']) }),
    ...(typeof d['type'] === 'string' && { type: d['type'] }),
    ...(typeof d['status'] === 'string' && { status: d['status'] as GlossaryEntryStatus }),
  };
}

function toGlossaryChangeRow(raw: unknown): GlossaryChangeRow {
  const d = dto(raw);
  const source = dto(d['source']);
  return {
    id: str(d['id']),
    at: str(d['at']),
    actor: str(d['actor']),
    action: str(d['action'], 'UPDATE') as GlossaryChangeAction,
    before: toTermFields(d['before']),
    after: toTermFields(d['after']),
    source: {
      kind: str(source['kind'], 'MANUAL') as GlossaryChangeSource,
      chapters: Array.isArray(source['chapters']) ? source['chapters'].filter((n): n is number => typeof n === 'number') : [],
    },
    reason: str(d['reason']),
  };
}

export type BulkAction = 'APPROVE' | 'DELETE';
export interface BulkResult {
  readonly done: number;
  readonly skipped: number;
}

export interface NewTerm {
  readonly original: string;
  readonly translated: string;
  readonly aliases: readonly string[];
  readonly reason?: string;
}

@Injectable({ providedIn: 'root' })
export class GlossaryApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string): Observable<GlossaryEntryRow[]> {
    return this.http.get<BaseResponse<unknown[]>>(base(novelId)).pipe(map((r) => unwrapData(r).map(toGlossaryEntryRow)));
  }

  create(novelId: string, term: NewTerm): Observable<GlossaryEntryRow> {
    return this.http.post<BaseResponse<unknown>>(base(novelId), term).pipe(map((r) => toGlossaryEntryRow(unwrapData(r))));
  }

  remove(novelId: string, id: string): Observable<void> {
    return this.http.delete(one(novelId, id)).pipe(map(() => undefined));
  }

  update(novelId: string, id: string, changes: Omit<NewTerm, 'original'>): Observable<GlossaryEntryRow> {
    return this.http
      .put<BaseResponse<unknown>>(one(novelId, id), changes)
      .pipe(map((r) => toGlossaryEntryRow(unwrapData(r))));
  }

  approve(novelId: string, id: string): Observable<GlossaryEntryRow> {
    return this.http
      .post<BaseResponse<unknown>>(`${one(novelId, id)}/actions/approve`, {})
      .pipe(map((r) => toGlossaryEntryRow(unwrapData(r))));
  }

  bulk(novelId: string, ids: readonly string[], action: BulkAction): Observable<BulkResult> {
    return this.http.post<BaseResponse<unknown>>(`${base(novelId)}/bulk`, { ids, action }).pipe(
      map((r) => {
        const d = dto(unwrapData(r));
        return { done: Number(d['done']) || 0, skipped: Number(d['skipped']) || 0 };
      }),
    );
  }

  history(novelId: string, id: string): Observable<GlossaryChangeRow[]> {
    return this.http
      .get<BaseResponse<unknown[]>>(`${one(novelId, id)}/history`)
      .pipe(map((r) => unwrapData(r).map(toGlossaryChangeRow)));
  }
}

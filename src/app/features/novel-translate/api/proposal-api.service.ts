import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { PROPOSAL_TYPES, type ProposalRow, type ProposalValue } from '../models/proposal.model';

const base = (novelId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/proposals`;

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

const toValue = (raw: unknown): ProposalValue =>
  Object.fromEntries(
    Object.entries(dto(raw)).map(([key, v]) => [key, Array.isArray(v) ? v.map(str).join(', ') : str(v)]),
  );

export function toProposalRow(raw: unknown): ProposalRow | null {
  const d = dto(raw);
  const type = PROPOSAL_TYPES.find((t) => t === d['type']);
  if (!type || !str(d['id'])) return null;
  const action = d['action'] === 'UPDATE' || d['action'] === 'DELETE' ? d['action'] : 'ADD';
  const status = d['status'];
  return {
    id: str(d['id']),
    type,
    action,
    ...(typeof d['fromChapter'] === 'number' ? { fromChapter: d['fromChapter'] } : {}),
    value: toValue(d['value']),
    ...(d['before'] ? { before: toValue(d['before']) } : {}),
    reason: str(d['reason']),
    chapters: Array.isArray(d['chapters']) ? d['chapters'].filter((c): c is number => typeof c === 'number') : [],
    status: status === 'APPLIED' || status === 'REJECTED' || status === 'STALE' ? status : 'PENDING',
  };
}

export type Decision = 'APPLY' | 'REJECT';
export interface Decided {
  readonly done: number;
  readonly skipped: readonly { readonly id: string; readonly reason: string }[];
}

@Injectable({ providedIn: 'root' })
export class ProposalApiService {
  private readonly http = inject(HttpClient);

  list(novelId: string, status: 'PENDING' | 'HANDLED'): Observable<ProposalRow[]> {
    return this.http
      .get<BaseResponse<unknown[]>>(base(novelId), { params: new HttpParams().set('status', status) })
      .pipe(
        map((r) =>
          unwrapData(r)
            .map(toProposalRow)
            .filter((row): row is ProposalRow => row !== null),
        ),
      );
  }

  decide(
    novelId: string,
    ids: readonly string[],
    decision: Decision,
    values?: Readonly<Record<string, ProposalValue>>,
  ): Observable<Decided> {
    return this.http
      .post<BaseResponse<unknown>>(`${base(novelId)}/decide`, {
        ids,
        decision,
        ...(decision === 'APPLY' && values && { values }),
      })
      .pipe(
        map((r) => {
          const d = dto(unwrapData(r));
          const skipped = Array.isArray(d['skipped']) ? d['skipped'] : [];
          return {
            done: typeof d['done'] === 'number' ? d['done'] : 0,
            skipped: skipped.map((s) => ({ id: str(dto(s)['id']), reason: str(dto(s)['reason']) })),
          };
        }),
      );
  }
}

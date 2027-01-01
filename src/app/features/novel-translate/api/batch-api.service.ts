import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, throwError } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { BaseResponse } from '@core/http/base-response.model';
import { ApiEnvelopeError, unwrapData } from '@core/http/error-message';
import { toChapterWaiting } from '../models/chapter-status.mapper';
import type { BatchRow } from '../models/batch.model';

const base = (novelId: string) =>
  `${environment.apiUrl.novelTranslateUrl}/novels/${encodeURIComponent(novelId)}/batches`;
const MAX_CHECKED_CHAPTERS = 50;

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function toBatchRow(raw: unknown): BatchRow {
  const d = dto(raw);
  const counts = dto(d['counts']);
  const running = dto(d['running']);
  const waiting = toChapterWaiting(running['waiting']);
  const needsLook = Array.isArray(d['needsLook']) ? d['needsLook'] : [];
  return {
    batchId: str(d['batchId']),
    kind: str(d['kind']),
    total: num(d['total']),
    counts: {
      WAITING: num(counts['WAITING']),
      RUNNING: num(counts['RUNNING']),
      DONE: num(counts['DONE']),
      NEEDS_LOOK: num(counts['NEEDS_LOOK']),
      CANCELLED: num(counts['CANCELLED']),
    },
    ...(d['running']
      ? {
          running: {
            chapterId: str(running['chapterId']),
            position: num(running['position']),
            ...(running['step'] ? { step: str(running['step']) } : {}),
            ...(typeof running['stepName'] === 'string' ? { stepName: running['stepName'] } : {}),
            ...(waiting ? { waiting } : {}),
          },
        }
      : {}),
    ...(Array.isArray(d['chapterIds'])
      ? {
          review: {
            chapterIds: d['chapterIds'].map(str),
            positions: Array.isArray(d['positions']) ? d['positions'].map(num) : [],
            part: num(d['part']),
            parts: num(d['parts']),
            pending: num(d['pending']),
          },
        }
      : {}),
    needsLook: needsLook.map((raw) => {
      const item = dto(raw);
      return { chapterId: str(item['chapterId']), position: num(item['position']), reason: str(item['reason']) };
    }),
  };
}

export interface QueuedResult {
  readonly queued: number;
  readonly skipped: number;
}

@Injectable({ providedIn: 'root' })
export class BatchApiService {
  private readonly http = inject(HttpClient);

  translate(novelId: string, chapterIds: readonly string[], retranslate: boolean): Observable<QueuedResult> {
    return this.queue(novelId, { kind: 'TRANSLATE', chapterIds, retranslate });
  }

  /** Soát ngữ cảnh: cả danh sách trong một lần. */
  review(novelId: string, chapterIds: readonly string[]): Observable<QueuedResult> {
    if (chapterIds.length > MAX_CHECKED_CHAPTERS) {
      return throwError(() => new ApiEnvelopeError(null, 'novelTranslate.batch.reviewTooMany', null, null));
    }
    return this.queue(novelId, { kind: 'CHECK', chapterIds });
  }

  private queue(novelId: string, body: object): Observable<QueuedResult> {
    return this.http
      .post<BaseResponse<unknown>>(base(novelId), body)
      .pipe(
        map((r) => {
          const d = dto(unwrapData(r));
          return { queued: num(d['queued']), skipped: num(d['skipped']) };
        }),
      );
  }

  list(novelId: string): Observable<BatchRow[]> {
    return this.http.get<BaseResponse<unknown[]>>(base(novelId)).pipe(map((r) => unwrapData(r).map(toBatchRow)));
  }

  cancel(novelId: string, batchId: string): Observable<void> {
    return this.http
      .post(`${base(novelId)}/${encodeURIComponent(batchId)}/cancel`, {})
      .pipe(map(() => undefined));
  }
}

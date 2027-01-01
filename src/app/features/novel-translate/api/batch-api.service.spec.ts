import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { BatchRow } from '../models/batch.model';
import { BatchApiService } from './batch-api.service';

describe('BatchApiService', () => {
  const setup = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { api: TestBed.inject(BatchApiService), http: TestBed.inject(HttpTestingController) };
  };

  it('gửi danh sách chương và đọc số đã xếp hàng', () => {
    const { api, http } = setup();
    let result: unknown;
    api.translate('n 1', ['000001'], true).subscribe((r) => (result = r));
    const request = http.expectOne((r) => r.url.endsWith('/novels/n%201/batches'));
    expect(request.request.body).toEqual({ kind: 'TRANSLATE', chapterIds: ['000001'], retranslate: true });
    request.flush({ data: { queued: 1, skipped: 2 } });
    expect(result).toEqual({ queued: 1, skipped: 2 });
  });

  it('gửi yêu cầu soát bằng kind CHECK', () => {
    const { api, http } = setup();
    api.review('n1', ['000001', '000002']).subscribe();

    const request = http.expectOne((r) => r.url.endsWith('/novels/n1/batches'));
    expect(request.request.body).toEqual({ kind: 'CHECK', chapterIds: ['000001', '000002'] });
    request.flush({ data: { queued: 2, skipped: 0 } });
    http.verify();
  });

  it('không gửi quá 50 chương và trả lý do đã dịch', () => {
    const { api, http } = setup();
    let error: unknown;
    api.review('n1', Array.from({ length: 51 }, (_, index) => String(index))).subscribe({
      error: (caught: unknown) => (error = caught),
    });

    expect(error).toEqual(expect.objectContaining({ message: 'novelTranslate.batch.reviewTooMany' }));
    http.expectNone((request) => request.url.endsWith('/novels/n1/batches'));
    http.verify();
  });

  it('đọc loạt thiếu trường mà không vỡ, và dừng đúng loạt', () => {
    const { api, http } = setup();
    let rows: BatchRow[] = [];
    api.list('n1').subscribe((r) => (rows = r));
    http.expectOne((r) => r.url.endsWith('/batches')).flush({ data: [{ batchId: 'b', total: 2, counts: { DONE: 2 } }] });
    expect(rows).toEqual([
      { batchId: 'b', kind: '', total: 2, counts: { WAITING: 0, RUNNING: 0, DONE: 2, NEEDS_LOOK: 0, CANCELLED: 0 }, needsLook: [] },
    ]);
    api.cancel('n1', 'b').subscribe();
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/batches/b/cancel')).flush({ data: { cancelled: 1 } });
    http.verify();
  });

  it('maps waiting details for the chapter currently running in a batch', () => {
    const { api, http } = setup();
    let rows: BatchRow[] = [];
    api.list('n1').subscribe((result) => (rows = result));
    http.expectOne((request) => request.url.endsWith('/batches')).flush({
      data: [
        {
          batchId: 'b1',
          running: {
            chapterId: 'c1',
            position: 3,
            stepName: 'Chấm',
            waiting: {
              stepName: 'Chấm',
              reason: 'MODEL_UNAVAILABLE',
              until: '2030-01-02T14:30:00.000Z',
            },
          },
        },
      ],
    });

    expect(rows[0].running).toEqual({
      chapterId: 'c1',
      position: 3,
      stepName: 'Chấm',
      waiting: {
        stepName: 'Chấm',
        reason: 'MODEL_UNAVAILABLE',
        until: '2030-01-02T14:30:00.000Z',
      },
    });
    http.verify();
  });
});

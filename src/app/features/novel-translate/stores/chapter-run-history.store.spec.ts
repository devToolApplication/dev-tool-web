import { TestBed } from '@angular/core/testing';
import { Observable, finalize, of, throwError } from 'rxjs';
import { ApiEnvelopeError } from '@core/http/error-message';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { TranslationPipelineApiService } from '../api/translation-pipeline-api.service';
import { ChapterRunHistoryStore } from './chapter-run-history.store';

const run: WorkflowRunDto = {
  runId: 'r1',
  flowKey: 'translation.chapter',
  version: 3,
  status: 'DONE',
  reason: 'COMPLETED',
  createdAt: '2026-12-30T10:00:00Z',
  finishedAt: '2026-12-30T10:02:00Z',
  waitingReason: null,
  waitingUntil: null,
};

describe('ChapterRunHistoryStore', () => {
  it('loads history only when requested and clears it when closed', () => {
    const listRuns = vi.fn(() => of([run]));
    TestBed.configureTestingModule({
      providers: [ChapterRunHistoryStore, { provide: TranslationPipelineApiService, useValue: { runKinds: () => of([]) } }, { provide: WorkflowRunHistoryApiService, useValue: { listRuns } }],
    });
    const store = TestBed.inject(ChapterRunHistoryStore);

    expect(listRuns).not.toHaveBeenCalled();
    store.load('novel/7', 'chapter/61');

    expect(listRuns).toHaveBeenCalledWith('novel/7/chapter/61');
    expect(store.runs()).toEqual([run]);
    store.clear();
    expect(store.runs()).toEqual([]);
  });

  it('retains the backend error and supports retry', () => {
    const failure = new ApiEnvelopeError('HISTORY_DOWN', 'Backend is unavailable', 503, null);
    const listRuns = vi.fn(() => throwError(() => failure));
    TestBed.configureTestingModule({
      providers: [ChapterRunHistoryStore, { provide: TranslationPipelineApiService, useValue: { runKinds: () => of([]) } }, { provide: WorkflowRunHistoryApiService, useValue: { listRuns } }],
    });
    const store = TestBed.inject(ChapterRunHistoryStore);
    store.load('n1', 'c1');

    expect(store.error()).toBe(failure.message);
    store.retry();
    expect(listRuns).toHaveBeenCalledTimes(2);
  });

  it('cancels a pending history request when the drawer clears', () => {
    let cancelled = 0;
    const listRuns = vi.fn(
      () =>
        new Observable<readonly WorkflowRunDto[]>(() => () => {
          cancelled += 1;
        }).pipe(finalize(() => undefined)),
    );
    TestBed.configureTestingModule({
      providers: [ChapterRunHistoryStore, { provide: TranslationPipelineApiService, useValue: { runKinds: () => of([]) } }, { provide: WorkflowRunHistoryApiService, useValue: { listRuns } }],
    });
    const store = TestBed.inject(ChapterRunHistoryStore);
    store.load('n1', 'c1');

    expect(store.loading()).toBe(true);
    store.clear();

    expect(cancelled).toBe(1);
    expect(store.loading()).toBe(false);
    expect(store.runs()).toEqual([]);
  });

  it('adds the kind of each run, and keeps the history when kinds cannot be read', () => {
    const runKinds = vi.fn(() => of([{ runId: 'r1', kind: 'REMEMBER' }]));
    TestBed.configureTestingModule({
      providers: [
        ChapterRunHistoryStore,
        { provide: WorkflowRunHistoryApiService, useValue: { listRuns: () => of([run]) } },
        { provide: TranslationPipelineApiService, useValue: { runKinds } },
      ],
    });
    const store = TestBed.inject(ChapterRunHistoryStore);
    store.load('n1', 'c1');

    expect(runKinds).toHaveBeenCalledWith('n1', 'c1');
    expect(store.runs()).toEqual([{ ...run, kind: 'REMEMBER' }]);

    runKinds.mockReturnValue(throwError(() => new Error('down')));
    store.retry();
    expect(store.runs()).toEqual([run]);
    expect(store.error()).toBeNull();
  });
});

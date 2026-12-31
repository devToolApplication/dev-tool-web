import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type { WorkflowRunTimelineDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { RunTimelineStore } from './run-timeline.store';

const timeline: WorkflowRunTimelineDto = {
  run: {
    runId: 'r1',
    flowKey: 'translation.chapter',
    businessKey: 'n1/c1',
    version: 3,
    status: 'DONE',
    reason: 'COMPLETED',
    createdAt: '2026-12-30T10:00:00Z',
    finishedAt: '2026-12-30T10:01:00Z',
    waitingReason: null,
    waitingUntil: null,
  },
  xml: '<definitions />',
  steps: [],
};

describe('RunTimelineStore', () => {
  it('loads one timeline and clears loading state', () => {
    const getTimeline = vi.fn(() => of(timeline));
    TestBed.configureTestingModule({ providers: [RunTimelineStore, { provide: WorkflowRunHistoryApiService, useValue: { getTimeline } }] });
    const store = TestBed.inject(RunTimelineStore);

    store.load('r1');

    expect(getTimeline).toHaveBeenCalledWith('r1');
    expect(store.timeline()).toEqual(timeline);
    expect(store.loading()).toBe(false);
  });

  it('retains the request error for the page to display', () => {
    const failure = new Error('Backend unavailable');
    TestBed.configureTestingModule({
      providers: [
        RunTimelineStore,
        { provide: WorkflowRunHistoryApiService, useValue: { getTimeline: () => throwError(() => failure) } },
      ],
    });
    const store = TestBed.inject(RunTimelineStore);

    store.load('r1');

    expect(store.timeline()).toBeNull();
    expect(store.error()).toBe(failure);
    expect(store.loading()).toBe(false);
  });
});

import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type {
  WorkflowRunTimelineDto,
  WorkflowTaskDto,
} from '@core/integrations/workflow-run-history/workflow-run-history.dto';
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

const task = (taskId: string): WorkflowTaskDto => ({
  taskId,
  status: 'COMPLETED',
  errorCode: null,
  errorMessage: null,
  provider: 'provider-a',
  model: 'model-a',
  createdAt: '2026-12-30T10:00:00Z',
  startedAt: '2026-12-30T10:00:01Z',
  finishedAt: '2026-12-30T10:00:02Z',
  prompt: '{}',
  outputSchema: {},
  result: {},
  rawText: null,
});

describe('RunTimelineStore', () => {
  it('loads one timeline and clears loading state', () => {
    const getTimeline = vi.fn(() => of(timeline));
    TestBed.configureTestingModule({
      providers: [
        RunTimelineStore,
        { provide: WorkflowRunHistoryApiService, useValue: { getTimeline } },
      ],
    });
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
        {
          provide: WorkflowRunHistoryApiService,
          useValue: { getTimeline: () => throwError(() => failure) },
        },
      ],
    });
    const store = TestBed.inject(RunTimelineStore);

    store.load('r1');

    expect(store.timeline()).toBeNull();
    expect(store.error()).toBe(failure);
    expect(store.loading()).toBe(false);
  });

  it('ignores a late AI task response after a newer task is selected', () => {
    const first = new Subject<WorkflowTaskDto>();
    const second = new Subject<WorkflowTaskDto>();
    const getTask = vi.fn((_runId: string, taskId: string) =>
      taskId === 'first' ? first : second,
    );
    TestBed.configureTestingModule({
      providers: [
        RunTimelineStore,
        { provide: WorkflowRunHistoryApiService, useValue: { getTask } },
      ],
    });
    const store = TestBed.inject(RunTimelineStore);

    store.loadTask('run', 'first');
    store.loadTask('run', 'second');
    second.next(task('second'));
    first.next(task('first'));

    expect(store.task()?.taskId).toBe('second');
  });

  it('marks a missing task as expired without masking other task errors', () => {
    TestBed.configureTestingModule({
      providers: [
        RunTimelineStore,
        {
          provide: WorkflowRunHistoryApiService,
          useValue: { getTask: () => throwError(() => new HttpErrorResponse({ status: 404 })) },
        },
      ],
    });
    const store = TestBed.inject(RunTimelineStore);

    store.loadTask('run', 'expired');

    expect(store.taskExpired()).toBe(true);
    expect(store.taskError()).toBeNull();
    expect(store.taskLoading()).toBe(false);
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { ApiEnvelopeError } from '@core/http/error-message';
import { WorkflowRunHistoryApiService } from './workflow-run-history-api.service';
import type {
  WorkflowRunDto,
  WorkflowRunTimelineDto,
  WorkflowTaskDto,
} from './workflow-run-history.dto';

const run: WorkflowRunDto = {
  runId: 'run/1',
  flowKey: 'translation.chapter',
  version: 3,
  status: 'DONE',
  reason: 'COMPLETED',
  createdAt: '2026-12-30T10:00:00Z',
  finishedAt: '2026-12-30T10:02:00Z',
  waitingReason: null,
  waitingUntil: null,
};

describe('WorkflowRunHistoryApiService', () => {
  let service: WorkflowRunHistoryApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WorkflowRunHistoryApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists recent runs using the chapter business key and unwraps the response', () => {
    let result: readonly WorkflowRunDto[] | undefined;
    service.listRuns('novel/7/chapter/61').subscribe((value) => (result = value));

    const request = http.expectOne(
      (candidate) =>
        candidate.url.endsWith('/workflow-runs') &&
        candidate.params.get('businessKey') === 'novel/7/chapter/61',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: [run] });

    expect(result).toEqual([run]);
  });

  it('loads one timeline with an encoded run ID', () => {
    const timeline: WorkflowRunTimelineDto & {
      run: WorkflowRunTimelineDto['run'] & { businessKey: string };
    } = {
      run: { ...run, businessKey: 'n1/c1' },
      xml: '<definitions />',
      steps: [],
    };
    let result: WorkflowRunTimelineDto | undefined;
    service.getTimeline('run/1').subscribe((value) => (result = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/workflow-runs/run%2F1/timeline'),
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: timeline });

    expect(result).toEqual(timeline);
  });

  it('loads one task for a run with both IDs encoded and unwraps the response', () => {
    const task: WorkflowTaskDto = {
      taskId: 'task/1',
      status: 'COMPLETED',
      errorCode: null,
      errorMessage: null,
      provider: 'provider-a',
      model: 'model-a',
      createdAt: '2026-12-30T10:00:00Z',
      startedAt: '2026-12-30T10:00:01Z',
      finishedAt: '2026-12-30T10:00:02Z',
      prompt: '{"segments":[]}',
      outputSchema: { type: 'object' },
      result: { segments: [{ id: 's1', text: 'Translated.' }] },
      rawText: null,
    };
    let result: WorkflowTaskDto | undefined;
    service.getTask('run/1', 'task/1').subscribe((value) => (result = value));

    const request = http.expectOne(
      `${environment.apiUrl.adminAiGenerator}/workflow-runs/run%2F1/tasks/task%2F1`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: task });

    expect(result).toEqual(task);
  });

  it('cancels a workflow run through novel-translate-service', () => {
    let completed = false;
    service.cancelRun('n 1', 'run/1').subscribe(() => (completed = true));

    const request = http.expectOne(
      `${environment.apiUrl.novelTranslateUrl}/novels/n%201/workflow-runs/run%2F1/cancel`,
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush({ data: { runId: 'run/1' } });

    expect(completed).toBe(true);
  });

  it('stops a novel and returns dequeued, cancelled, and failed counts', () => {
    let result: { dequeued: number; cancelled: number; failed: number } | undefined;
    service.stopNovel('n 1').subscribe((value) => (result = value));

    const request = http.expectOne(`${environment.apiUrl.novelTranslateUrl}/novels/n%201/stop`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush({ data: { dequeued: 4, cancelled: 2, failed: 1 } });

    expect(result).toEqual({ dequeued: 4, cancelled: 2, failed: 1 });
  });

  it('preserves API envelope errors', () => {
    let error: unknown;
    service.listRuns('n1/c1').subscribe({ error: (value: unknown) => (error = value) });
    http
      .expectOne((request) => request.url.endsWith('/workflow-runs'))
      .flush({
        data: null,
        errorCode: 'RUN_HISTORY_UNAVAILABLE',
        errorMessage: 'History is unavailable.',
        status: 503,
      });

    expect(error).toBeInstanceOf(ApiEnvelopeError);
    expect(error).toMatchObject({
      errorCode: 'RUN_HISTORY_UNAVAILABLE',
      errorMessage: 'History is unavailable.',
    });
  });
});

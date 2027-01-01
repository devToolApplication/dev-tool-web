import { BPMN_ADAPTER_FACTORY } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import { BpmnEditorComponent } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.component';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { WorkflowRunHistoryApiService } from '@core/integrations/workflow-run-history/workflow-run-history-api.service';
import type {
  WorkflowRunTimelineDto,
  WorkflowTaskDto,
} from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { Button } from '@shared/ui/primitives/button/button';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { WorkflowModule } from '../../workflow.module';
import { RunTimelinePage } from './run-timeline.page';

const timeline: WorkflowRunTimelineDto = {
  run: {
    runId: 'run-1',
    flowKey: 'translation.chapter',
    businessKey: 'n1/c1',
    version: 3,
    status: 'DONE',
    reason: 'COMPLETED',
    createdAt: '2026-12-30T10:00:00Z',
    finishedAt: '2026-12-30T10:02:05Z',
    waitingReason: null,
    waitingUntil: null,
  },
  xml: '<definitions />',
  steps: [
    {
      nodeId: 'meaning',
      name: 'Chấm sát nghĩa',
      kind: 'TASK',
      block: 'meaning',
      state: 'DONE',
      startedAt: '2026-12-30T10:00:00Z',
      endedAt: '2026-12-30T10:02:05Z',
      round: 1,
      outcome: 'success',
      notes: [{ model: 'gpt-6-luna', attempt: 1 }],
    },
  ],
};

interface AiCallFixture {
  readonly taskId: string;
  readonly attempt: number;
  readonly model: string;
  readonly status: string;
  readonly usage: {
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly cachedInputTokens: number;
  } | null;
}

type WorkflowStepWithAiCalls = WorkflowRunTimelineDto['steps'][number] & {
  readonly aiCalls: readonly AiCallFixture[];
};

function aiCall(
  taskId: string,
  attempt: number,
  model: string,
  status: string,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens: number,
): AiCallFixture {
  return {
    taskId,
    attempt,
    model,
    status,
    usage: { inputTokens, outputTokens, cachedInputTokens },
  };
}

function aiStep(
  aiCalls: readonly AiCallFixture[],
  overrides: Partial<WorkflowRunTimelineDto['steps'][number]> = {},
): WorkflowStepWithAiCalls {
  return {
    ...timeline.steps[0]!,
    ...overrides,
    notes:
      overrides.notes ??
      aiCalls.map((call) => ({
        taskId: call.taskId,
        attempt: call.attempt,
        model: call.model,
        status: call.status,
      })),
    aiCalls,
  };
}

function timelineWithAiCalls(
  steps: readonly WorkflowStepWithAiCalls[],
  run = timeline.run,
): WorkflowRunTimelineDto {
  return {
    ...timeline,
    run,
    steps: steps as unknown as WorkflowRunTimelineDto['steps'],
  };
}

function setup(
  api: {
    getTimeline: ReturnType<typeof vi.fn>;
    getTask?: ReturnType<typeof vi.fn>;
    cancelRun?: ReturnType<typeof vi.fn>;
  },
  canExecute = false,
) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [WorkflowModule],
    providers: [
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ runId: 'run-1' }) } },
      },
      { provide: WorkflowRunHistoryApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => canExecute } },
      // Real bpmn-js would still be loading when the environment is torn down.
      { provide: BPMN_ADAPTER_FACTORY, useValue: () => new Promise(() => undefined) },
    ],
  });
  const fixture = TestBed.createComponent(RunTimelinePage);
  fixture.detectChanges();
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

describe('RunTimelinePage', () => {
  it('opens the task drawer and requests the selected task for the current run', () => {
    const task: WorkflowTaskDto = {
      taskId: 'task-1',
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
      result: { answer: 'AI answer.' },
      rawText: null,
    };
    const getTask = vi.fn(() => of(task));
    const withTask: WorkflowRunTimelineDto = {
      ...timeline,
      steps: [{ ...timeline.steps[0]!, notes: [{ taskId: 'task-1', attempt: 1 }] }],
    };
    const { fixture, host } = setup({ getTimeline: vi.fn(() => of(withTask)), getTask });
    (host.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const openButton = fixture.debugElement
      .queryAll(By.directive(Button))
      .find(
        (element) => (element.componentInstance as Button).label === 'workflow.runs.aiResult.open',
      );

    openButton?.componentInstance.buttonClick.emit();
    fixture.detectChanges();

    expect(getTask).toHaveBeenCalledWith('run-1', 'task-1');
    expect(document.body.textContent).toContain('AI answer.');
    fixture.destroy();
  });

  it('ignores a late response from the previously selected task', () => {
    const first = new Subject<WorkflowTaskDto>();
    const second = new Subject<WorkflowTaskDto>();
    const getTask = vi.fn((_runId: string, taskId: string) =>
      taskId === 'task-1' ? first : second,
    );
    const withTasks: WorkflowRunTimelineDto = {
      ...timeline,
      steps: [
        {
          ...timeline.steps[0]!,
          notes: [
            { taskId: 'task-1', attempt: 1 },
            { taskId: 'task-2', attempt: 2 },
          ],
        },
      ],
    };
    const { fixture, host } = setup({ getTimeline: vi.fn(() => of(withTasks)), getTask });
    (host.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const openButtons = fixture.debugElement
      .queryAll(By.directive(Button))
      .filter(
        (element) => (element.componentInstance as Button).label === 'workflow.runs.aiResult.open',
      );

    openButtons[0]?.componentInstance.buttonClick.emit();
    openButtons[1]?.componentInstance.buttonClick.emit();
    second.next({
      taskId: 'task-2',
      status: 'COMPLETED',
      errorCode: null,
      errorMessage: null,
      provider: 'provider-a',
      model: 'model-a',
      createdAt: '2026-12-30T10:00:00Z',
      startedAt: null,
      finishedAt: null,
      prompt: '{}',
      outputSchema: {},
      result: { answer: 'New task answer.' },
      rawText: null,
    });
    first.next({
      taskId: 'task-1',
      status: 'COMPLETED',
      errorCode: null,
      errorMessage: null,
      provider: 'provider-a',
      model: 'model-a',
      createdAt: '2026-12-30T10:00:00Z',
      startedAt: null,
      finishedAt: null,
      prompt: '{}',
      outputSchema: {},
      result: { answer: 'Late old answer.' },
      rawText: null,
    });
    fixture.detectChanges();

    expect(getTask).toHaveBeenNthCalledWith(1, 'run-1', 'task-1');
    expect(getTask).toHaveBeenNthCalledWith(2, 'run-1', 'task-2');
    expect(document.body.textContent).toContain('New task answer.');
    expect(document.body.textContent).not.toContain('Late old answer.');
    fixture.destroy();
  });

  it('shows cancel only for running translation runs with execution permission', () => {
    const activeTranslation: WorkflowRunTimelineDto = {
      ...timeline,
      run: { ...timeline.run, status: 'RUNNING', finishedAt: null },
    };
    const { fixture, host } = setup({ getTimeline: vi.fn(() => of(activeTranslation)) }, true);

    expect(
      fixture.debugElement
        .queryAll(By.directive(Button))
        .some(
          (element) =>
            (element.componentInstance as Button).label === 'novelTranslate.runHistory.cancel',
        ),
    ).toBe(true);
    expect(host.textContent).toContain('Huỷ');

    const noPermission = setup({ getTimeline: vi.fn(() => of(activeTranslation)) });
    expect(noPermission.host.textContent).not.toContain('Huỷ');

    const completed = setup({ getTimeline: vi.fn(() => of(timeline)) }, true);
    expect(completed.host.textContent).not.toContain('Huỷ');

    const otherFlow = setup(
      {
        getTimeline: vi.fn(() =>
          of({
            ...activeTranslation,
            run: { ...activeTranslation.run, flowKey: 'review.chapter' },
          }),
        ),
      },
      true,
    );
    expect(otherFlow.host.textContent).not.toContain('Huỷ');
  });

  it('confirms, cancels using the novel ID in businessKey, and reloads the timeline', async () => {
    const activeTranslation: WorkflowRunTimelineDto = {
      ...timeline,
      run: {
        ...timeline.run,
        businessKey: 'novel-7/chapter-61',
        status: 'RUNNING',
        finishedAt: null,
      },
    };
    const getTimeline = vi.fn(() => of(activeTranslation));
    const cancelRun = vi.fn(() => of(undefined));
    const { fixture } = setup({ getTimeline, cancelRun }, true);
    const confirm = vi
      .spyOn(TestBed.inject(ConfirmDialogService), 'confirm')
      .mockResolvedValue(true);
    const cancelButton = fixture.debugElement
      .queryAll(By.directive(Button))
      .find(
        (element) =>
          (element.componentInstance as Button).label === 'novelTranslate.runHistory.cancel',
      );

    cancelButton?.componentInstance.buttonClick.emit();
    await fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'novelTranslate.runHistory.cancelTitle',
        confirmText: 'novelTranslate.runHistory.cancel',
        variant: 'danger',
      }),
    );
    expect(cancelRun).toHaveBeenCalledWith('novel-7', 'run-1');
    expect(getTimeline).toHaveBeenCalledTimes(2);
  });

  it('shows run summary, timeline rows, and expandable notes', () => {
    const { fixture, host } = setup({ getTimeline: vi.fn(() => of(timeline)) });

    expect(host.textContent).toContain('translation.chapter');
    expect(host.textContent).toContain('Chấm sát nghĩa');
    expect(host.textContent).not.toContain('gpt-6-luna');

    (host.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(host.textContent).toContain('gpt-6-luna');
    expect(host.querySelector('.wf-run-step__toggle')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('opens the read-only diagram tab without affecting the timeline data', () => {
    const { fixture, host } = setup({ getTimeline: vi.fn(() => of(timeline)) });
    fixture.componentInstance.setTab('diagram');
    fixture.detectChanges();

    expect(host.querySelector('wf-run-timeline-diagram-tab')).not.toBeNull();
    expect(host.textContent).toContain('translation.chapter');
  });

  it('renders the backend error instead of an empty timeline', () => {
    const { host } = setup({
      getTimeline: vi.fn(() => throwError(() => new Error('Backend down'))),
    });

    expect(host.textContent).toContain('Không tải được lịch sử chạy.');
    expect(host.textContent).not.toContain('This run has no recorded steps.');
  });

  it('shows a running run with a wait reason as waiting in the summary', () => {
    const waitingTimeline: WorkflowRunTimelineDto = {
      ...timeline,
      run: {
        ...timeline.run,
        status: 'RUNNING',
        waitingReason: 'MODEL_UNAVAILABLE',
        finishedAt: null,
      },
    };
    const { host } = setup({ getTimeline: vi.fn(() => of(waitingTimeline)) });

    expect(host.textContent).toContain('Đang chờ');
    expect(host.textContent).not.toContain('Đang chạy');
  });

  it('translates run and wait reasons instead of rendering enum codes', () => {
    const waitingTimeline: WorkflowRunTimelineDto = {
      ...timeline,
      run: {
        ...timeline.run,
        status: 'RUNNING',
        reason: 'AI_ERROR',
        waitingReason: 'MODEL_UNAVAILABLE',
        finishedAt: null,
      },
    };
    const { host } = setup({ getTimeline: vi.fn(() => of(waitingTimeline)) });

    expect(host.textContent).toContain('Lỗi AI');
    expect(host.textContent).toContain('Model không khả dụng');
    expect(host.textContent).not.toContain('AI_ERROR');
    expect(host.textContent).not.toContain('MODEL_UNAVAILABLE');
  });

  it('shows run totals in the header before the tab controls', () => {
    const { host } = setup({ getTimeline: vi.fn(() => of(timeline)) });
    const summary = host.querySelector('.wf-run-summary__totals');
    const tabs = host.querySelector('app-tabs');

    expect(summary).not.toBeNull();
    expect(summary?.textContent).toContain('Thời gian làm việc');
    expect(summary?.textContent).toContain('Thời gian chờ');
    expect(summary?.textContent).toContain('Tổng thời gian');
    expect(summary?.textContent).toContain('Số lỗi');
    expect(summary).not.toBeNull();
    expect(
      summary!.compareDocumentPosition(tabs as Node) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('hands the step colours and repeat counts to the diagram', () => {
    const repeated: WorkflowRunTimelineDto = {
      ...timeline,
      steps: [{ ...timeline.steps[0]!, notes: [{ attempt: 1 }, { attempt: 2 }] }],
    };
    const { fixture } = setup({ getTimeline: vi.fn(() => of(repeated)) });
    fixture.componentInstance.setTab('diagram');
    fixture.detectChanges();

    const editor = fixture.debugElement.query(By.directive(BpmnEditorComponent))
      .componentInstance as BpmnEditorComponent;

    expect(editor.elementMarkers()).toEqual([{ id: 'meaning', marker: 'app-bpmn-run-done' }]);
    expect(editor.overlays()).toEqual([
      { id: 'meaning', label: '×2', className: 'app-bpmn-overlay--done' },
    ]);
  });

  it('does not start a failed row with a separator when there is no outcome', () => {
    const failed: WorkflowRunTimelineDto = {
      ...timeline,
      steps: [
        {
          ...timeline.steps[0]!,
          state: 'FAILED',
          outcome: null,
          notes: [{ attempt: 1, errorCode: 'ACCOUNT_UNAVAILABLE' }],
        },
      ],
    };
    const { host } = setup({ getTimeline: vi.fn(() => of(failed)) });

    const detail = host.querySelector('.wf-run-step__main small')?.textContent?.trim() ?? '';

    expect(detail).toBe('Hết lượt model hoặc tài khoản tạm không dùng được');
  });

  it('UT-01 AC-04 shows the mockup run token total, split, and six AI calls', () => {
    const calls = [
      aiCall('task-1', 1, 'gpt-6-luna', 'COMPLETED', 12940, 1880, 0),
      aiCall('task-2', 1, 'gpt-6-luna', 'COMPLETED', 8760, 550, 0),
      aiCall('task-3', 1, 'gemini', 'FAILED', 9020, 2110, 0),
      aiCall('task-4', 2, 'gemini', 'COMPLETED', 9080, 2195, 6400),
      aiCall('task-5', 1, 'gpt-6-luna', 'COMPLETED', 7420, 520, 0),
      {
        taskId: 'task-6',
        attempt: 1,
        model: 'gpt-6-luna',
        status: 'RUNNING',
        usage: null,
      },
    ];
    const sample = timelineWithAiCalls([
      aiStep([calls[0]!], { name: 'Đọc và tìm lỗi' }),
      aiStep([calls[1]!], { name: 'Chấm lỗi đáng sửa' }),
      aiStep([calls[2]!, calls[3]!], {
        name: 'Sửa các câu lỗi',
        notes: [
          { taskId: 'task-3', attempt: 1, model: 'gemini', status: 'FAILED' },
          { taskId: 'task-4', attempt: 2, model: 'gemini', status: 'COMPLETED' },
          { taskId: 'task-4', attempt: 2, model: 'gemini', status: 'COMPLETED' },
        ],
      }),
      aiStep([calls[4]!], { name: 'Kiểm tra lại bản sửa' }),
      aiStep([], { name: 'Lưu bản dịch' }),
      aiStep([calls[5]!], { name: 'Viết báo cáo soát', state: 'RUNNING', endedAt: null }),
    ]);
    const { host } = setup({ getTimeline: vi.fn(() => of(sample)) });
    const summary = host.querySelector('.wf-run-summary')?.textContent?.replace(/\s+/g, ' ') ?? '';

    expect(summary).toContain('Token đã dùng');
    expect(summary).toContain('54.475');
    expect(summary).toContain('47.220');
    expect(summary).toContain('7.255');
    expect(summary).toContain('6.400');
    const callCount = [...host.querySelectorAll('.wf-run-summary dt')]
      .find((label) => label.textContent?.trim() === 'Lượt gọi AI')
      ?.parentElement?.querySelector('dd')
      ?.textContent?.trim();
    expect(callCount).toBe('6');
    expect(host.textContent).toContain('14.820');
    expect(host.textContent).toContain('9.310');
    expect(host.textContent).toContain('22.405');
    expect(host.textContent).toContain('7.940');
    const firstStep = [...host.querySelectorAll<HTMLElement>('.wf-run-step')].find((element) =>
      element.textContent?.includes('Đọc và tìm lỗi'),
    );
    expect(firstStep?.textContent?.replace(/\s+/g, ' ')).toContain('vào 12.940 · ra 1.880');
  });

  it('UT-02 AC-04 distinguishes no AI, missing usage, and a running call', () => {
    const sample = timelineWithAiCalls([
      aiStep([], { name: 'Lưu bản dịch' }),
      aiStep(
        [{ taskId: 'task-missing', attempt: 1, model: 'gemini', status: 'COMPLETED', usage: null }],
        { name: 'Thiếu usage' },
      ),
      aiStep(
        [{ taskId: 'task-running', attempt: 1, model: 'gemini', status: 'RUNNING', usage: null }],
        { name: 'Đang chạy', state: 'RUNNING', endedAt: null },
      ),
    ]);
    const { host } = setup({ getTimeline: vi.fn(() => of(sample)) });
    const stepText = (name: string) =>
      [...host.querySelectorAll<HTMLElement>('.wf-run-step')]
        .find((element) => element.textContent?.includes(name))
        ?.textContent?.replace(/\s+/g, ' ') ?? '';

    expect(stepText('Lưu bản dịch')).toContain('không dùng AI');
    expect(stepText('Thiếu usage')).toContain('—');
    expect(stepText('Đang chạy')).toContain('đang chạy…');
  });

  it('UT-03 AC-04 includes failed and retried calls once when notes repeat a taskId', () => {
    const retriedStep = aiStep(
      [
        aiCall('task-failed', 1, 'gemini', 'FAILED', 9020, 2110, 0),
        aiCall('task-retry', 2, 'gemini', 'COMPLETED', 9080, 2195, 6400),
      ],
      {
        name: 'Sửa các câu lỗi',
        notes: [
          { taskId: 'task-failed', attempt: 1, model: 'gemini', status: 'FAILED' },
          { taskId: 'task-retry', attempt: 2, model: 'gemini', status: 'COMPLETED' },
          { taskId: 'task-retry', attempt: 2, model: 'gemini', status: 'COMPLETED' },
        ],
      },
    );
    const { fixture, host } = setup({
      getTimeline: vi.fn(() => of(timelineWithAiCalls([retriedStep]))),
    });
    (host.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const attemptRows = host.querySelectorAll('[role="table"] [role="rowgroup"] [role="row"]');
    const attemptsTable = host.querySelector('[role="table"]');

    expect(host.textContent).toContain('22.405');
    expect(host.textContent).toContain('11.130');
    expect(host.textContent).toContain('11.275');
    expect(attemptRows).toHaveLength(2);
    expect(attemptsTable?.textContent).toContain('Lần 1');
    expect(attemptsTable?.textContent).toContain('Lần 2');
    expect(attemptsTable?.textContent).toContain('6.400');
  });

  it('UT-04 AC-04 retains an expired task call with no token usage', () => {
    const expiredCall: AiCallFixture = {
      taskId: 'task-expired',
      attempt: 1,
      model: 'gemini',
      status: 'COMPLETED',
      usage: null,
    };
    const getTask = vi.fn(() =>
      throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found' })),
    );
    const { fixture, host } = setup({
      getTimeline: vi.fn(() =>
        of(timelineWithAiCalls([aiStep([expiredCall], { name: 'Kết quả hết hạn' })])),
      ),
      getTask,
    });
    const step = host.querySelector('.wf-run-step') as HTMLElement;
    (step.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const openResult = fixture.debugElement
      .queryAll(By.directive(Button))
      .find(
        (element) => (element.componentInstance as Button).label === 'workflow.runs.aiResult.open',
      );
    openResult?.componentInstance.buttonClick.emit();
    fixture.detectChanges();

    expect(getTask).toHaveBeenCalledWith('run-1', 'task-expired');
    expect(document.body.textContent).toContain('Kết quả đã quá hạn lưu');
    expect(step.textContent).toContain('—');
  });
});

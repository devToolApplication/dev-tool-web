import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@shared/ui/primitives/button/button';
import { By } from '@angular/platform-browser';
import { WorkflowModule } from '../../../workflow.module';
import type { WorkflowStepView } from '../run-timeline.vm';
import { RunTimelineStepsTabComponent } from './run-timeline-steps-tab.component';

const step: WorkflowStepView = {
  nodeId: 'meaning',
  name: 'Chấm sát nghĩa',
  kind: 'TASK',
  block: 'meaning',
  state: 'DONE',
  startedAt: '2026-12-30T10:00:00Z',
  endedAt: '2026-12-30T10:01:00Z',
  round: 1,
  outcome: 'success',
  notes: [{ model: 'gpt-6-luna', errorCodeLabel: null, waitReasonLabel: null }],
  duration: '1m 00s',
  stateLabel: 'workflow.runs.stepState.DONE',
  stateVariant: 'success',
  outcomeLabel: 'workflow.runs.outcome.success',
};

describe('RunTimelineStepsTabComponent', () => {
  it('expands one step and shows its notes', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [step]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('gpt-6-luna');
    expect(
      fixture.nativeElement.querySelector('.wf-run-step__toggle')?.getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('shows the result action only for notes with a task ID and emits the selected task', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      {
        ...step,
        notes: [
          { taskId: 'task-1', attempt: 1, errorCodeLabel: null, waitReasonLabel: null },
          { attempt: 2, errorCodeLabel: null, waitReasonLabel: null },
        ],
      },
    ]);
    fixture.detectChanges();
    const selected = vi.fn();
    fixture.componentInstance.aiResultSelected.subscribe(selected);
    (fixture.nativeElement.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    const actions = fixture.debugElement
      .queryAll(By.directive(Button))
      .filter(
        (element) => (element.componentInstance as Button).label === 'workflow.runs.aiResult.open',
      );
    expect(actions).toHaveLength(1);

    actions[0]!.componentInstance.buttonClick.emit();
    expect(selected).toHaveBeenCalledWith({
      taskId: 'task-1',
      title: 'Chấm sát nghĩa',
      block: 'meaning',
    });
  });

  it('shows one labeled summary with unique note details', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      {
        ...step,
        notes: [
          {
            event: 'STARTED',
            at: '2026-12-30T10:00:00Z',
            model: 'gpt-6-luna',
            attempt: 1,
            errorCode: 'NETWORK_ERROR',
            message: 'Network dropped',
            waitReason: 'AI_RETRY',
          },
          {
            event: 'FINISHED',
            at: '2026-12-30T10:01:00Z',
            model: 'gpt-6-luna',
            attempt: 1,
            errorCode: 'NETWORK_ERROR',
            message: 'Network dropped',
            waitReason: 'AI_RETRY',
          },
          {
            event: 'FINISHED',
            at: '2026-12-30T10:02:00Z',
            errorCode: 'TIMEOUT',
            message: 'Request timed out',
          },
        ],
      },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.wf-run-note')).toHaveLength(1);
    const summary = fixture.nativeElement.querySelector('.wf-run-note') as HTMLElement;
    expect(summary.textContent).toContain('Bắt đầu');
    expect(summary.textContent).toContain('Kết thúc');
    expect(summary.textContent).toContain('Model');
    expect(summary.textContent).toContain('Mã lỗi');
    expect(summary.textContent).toContain('Thông báo lỗi');
    expect(summary.textContent).toContain('Lý do chờ');
    expect(summary.textContent?.match(/gpt-6-luna/g)).toHaveLength(1);
    const attempt = [...summary.querySelectorAll('div')].find(
      (field) => field.querySelector('dt')?.textContent?.trim() === 'Lần thử',
    );
    expect(attempt?.querySelector('dd')?.textContent?.trim()).toBe('1');
    expect(summary.textContent?.match(/Lỗi mạng/g)).toHaveLength(1);
    expect(summary.textContent?.match(/Quá thời gian chờ/g)).toHaveLength(1);
    expect(summary.textContent?.match(/Network dropped/g)).toHaveLength(1);
    expect(summary.textContent?.match(/Request timed out/g)).toHaveLength(1);
    expect(summary.textContent).toContain('Request timed out');
    expect(summary.textContent?.match(/Đang chờ thử lại AI/g)).toHaveLength(1);
    expect(summary.textContent).not.toContain('1m 00s');
  });

  it('omits the end time while a step is running', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [{ ...step, state: 'RUNNING', endedAt: null }]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.wf-run-note')?.textContent).toContain('Bắt đầu');
    expect(fixture.nativeElement.querySelector('.wf-run-note')?.textContent).not.toContain(
      'Kết thúc',
    );
  });

  it('shows one start/end summary when a row has no notes', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [{ ...step, notes: [] }]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.wf-run-note')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.wf-run-note')?.textContent).toContain('Bắt đầu');
    expect(fixture.nativeElement.querySelector('.wf-run-note')?.textContent).toContain('Kết thúc');
  });

  it('shows the raw error code and message instead of the unknown error label', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      {
        ...step,
        notes: [{ errorCode: 'FUTURE_ERROR', message: 'The service returned a new failure' }],
      },
    ]);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.wf-run-step__main')?.textContent.replace(/\s+/g, ' '),
    ).toContain('FUTURE_ERROR · The service returned a new failure');
    expect(fixture.nativeElement.querySelector('.wf-run-step__main')?.textContent).not.toContain(
      'Lỗi không xác định',
    );
  });

  it('keeps the original message next to a known error label in a collapsed row', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      { ...step, notes: [{ errorCode: 'NETWORK_ERROR', message: 'socket hang up' }] },
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.wf-run-step__main')?.textContent).toContain(
      'socket hang up',
    );
  });

  it('translates wait reasons and error codes in expanded notes', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      {
        ...step,
        outcome: 'fail',
        outcomeLabel: 'workflow.runs.outcome.fail',
        notes: [
          {
            event: 'WAITING',
            waitReason: 'MODEL_UNAVAILABLE',
            errorCode: 'AI_TIMEOUT',
            errorCodeLabel: 'workflow.runs.reason.AI_TIMEOUT',
            waitReasonLabel: 'workflow.runs.waitReason.MODEL_UNAVAILABLE',
          },
        ],
      },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wf-run-step__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Model không khả dụng');
    expect(fixture.nativeElement.textContent).toContain('AI hết thời gian chờ');
    expect(fixture.nativeElement.textContent).toContain('Chưa đạt');
    expect(fixture.nativeElement.textContent).not.toContain('MODEL_UNAVAILABLE');
    expect(fixture.nativeElement.textContent).not.toContain('AI_TIMEOUT');
    expect(fixture.nativeElement.textContent).not.toContain('fail');
  });

  it('renders an axis bar and keeps the duration in the row', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [step]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.wf-run-timeline__axis')).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.wf-run-step__track .wf-run-step__bar'),
    ).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.wf-run-step__duration')?.textContent).toContain(
      '1m 00s',
    );
  });

  it('renders retries and their wait as separate timeline rows', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      {
        ...step,
        state: 'DONE',
        notes: [
          {
            attempt: 1,
            event: 'STARTED',
            at: '2026-12-30T10:00:00Z',
            errorCode: null,
            errorCodeLabel: null,
            waitReasonLabel: null,
          },
          {
            attempt: 1,
            event: 'FINISHED',
            at: '2026-12-30T10:01:00Z',
            errorCode: 'AI_TIMEOUT',
            errorCodeLabel: 'workflow.runs.reason.AI_TIMEOUT',
            waitReasonLabel: null,
          },
          {
            attempt: 1,
            event: 'WAITING',
            at: '2026-12-30T10:01:00Z',
            waitReason: 'MODEL_UNAVAILABLE',
            waitReasonLabel: 'workflow.runs.waitReason.MODEL_UNAVAILABLE',
            errorCode: null,
            errorCodeLabel: null,
            until: '2026-12-30T10:05:00Z',
          },
          {
            attempt: 2,
            event: 'STARTED',
            at: '2026-12-30T10:05:00Z',
            errorCode: null,
            errorCodeLabel: null,
            waitReasonLabel: null,
          },
        ],
      },
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.wf-run-step')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.wf-run-step--wait')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Lần 1');
    expect(fixture.nativeElement.textContent).toContain('Model không khả dụng');
    expect(fixture.nativeElement.textContent).toContain('AI hết thời gian chờ');
    expect(fixture.nativeElement.textContent).toContain('Lần 2');
  });

  it('provides an accessible only-errors-and-waits toggle', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [step]);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[role="switch"][aria-label="Chỉ lỗi và chờ"]'),
    ).not.toBeNull();
  });

  it('filters successful rows out when only errors and waits is enabled', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      step,
      {
        ...step,
        nodeId: 'failed',
        name: 'Failed step',
        state: 'FAILED',
        outcome: null,
        outcomeLabel: null,
      },
    ]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[role="switch"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.wf-run-step')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Failed step');
    expect(fixture.nativeElement.textContent).not.toContain('Chấm sát nghĩa');
  });
});

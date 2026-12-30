import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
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
    expect(fixture.nativeElement.querySelector('.wf-run-step__toggle')?.getAttribute('aria-expanded')).toBe('true');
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
    expect(fixture.nativeElement.querySelector('.wf-run-step__track .wf-run-step__bar')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.wf-run-step__duration')?.textContent).toContain('1m 00s');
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

    expect(fixture.nativeElement.querySelector('[role="switch"][aria-label="Chỉ lỗi và chờ"]')).not.toBeNull();
  });

  it('filters successful rows out when only errors and waits is enabled', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineStepsTabComponent);
    fixture.componentRef.setInput('steps', [
      step,
      { ...step, nodeId: 'failed', name: 'Failed step', state: 'FAILED', outcome: null, outcomeLabel: null },
    ]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[role="switch"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.wf-run-step')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Failed step');
    expect(fixture.nativeElement.textContent).not.toContain('Chấm sát nghĩa');
  });
});

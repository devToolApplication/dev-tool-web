import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  toBpmnRunView,
  deriveWorkflowTimeline,
  filterWorkflowTimelineRows,
  toWorkflowStepViews,
  workflowRunOutcomeKey,
  workflowRunReasonKey,
  workflowRunStatusKey,
  workflowRunStatusVariant,
  workflowWaitReasonKey,
} from './run-timeline.vm';
import type { WorkflowStepDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';

const step = (overrides: Partial<WorkflowStepDto> = {}): WorkflowStepDto => ({
  nodeId: 'translate',
  name: 'Translate',
  kind: 'TASK',
  block: 'translate',
  state: 'DONE',
  startedAt: '2026-12-30T10:00:00Z',
  endedAt: '2026-12-30T10:02:05Z',
  round: 1,
  outcome: 'success',
  notes: [],
  ...overrides,
});

describe('run-timeline.vm', () => {
  it('formats valid durations and rejects missing or reversed dates', () => {
    expect(formatDuration('2026-12-30T10:00:00Z', '2026-12-30T10:02:05Z')).toBe('2m 05s');
    expect(formatDuration('2026-12-30T10:00:00Z', '2026-12-30T11:00:00Z')).toBe('1h 00m');
    expect(formatDuration(null, null)).toBeNull();
    expect(formatDuration('2026-12-30T10:02:00Z', '2026-12-30T10:00:00Z')).toBeNull();
  });

  it('maps step display data and run status variants', () => {
    expect(toWorkflowStepViews([step()])[0]).toMatchObject({ duration: '2m 05s', stateLabel: 'workflow.runs.stepState.DONE' });
    expect(workflowRunStatusVariant('FAILED')).toBe('danger');
    expect(workflowRunStatusVariant('UNKNOWN')).toBe('muted');
    expect(workflowRunStatusKey('UNRECOGNIZED')).toBe('workflow.runs.status.UNKNOWN');
  });

  it('maps the backend STOPPED status to its shared translated status', () => {
    expect(workflowRunStatusKey('STOPPED')).toBe('workflow.runs.status.STOPPED');
  });

  it('keeps the existing CANCELLED status translation', () => {
    expect(workflowRunStatusKey('CANCELLED')).toBe('workflow.runs.status.CANCELLED');
  });

  it('maps known reasons and hides unknown enum codes behind generic labels', () => {
    expect(workflowRunReasonKey('AI_TIMEOUT')).toBe('workflow.runs.reason.AI_TIMEOUT');
    expect(workflowWaitReasonKey('AI_RETRY')).toBe('workflow.runs.waitReason.AI_RETRY');
    expect(workflowRunReasonKey('NEW_BACKEND_REASON')).toBe('workflow.runs.reason.UNKNOWN');
    expect(workflowWaitReasonKey('NEW_WAIT_REASON')).toBe('workflow.runs.waitReason.UNKNOWN');
  });

  it('maps review outcomes to translated labels', () => {
    expect(workflowRunOutcomeKey('success')).toBe('workflow.runs.outcome.success');
    expect(workflowRunOutcomeKey('fail')).toBe('workflow.runs.outcome.fail');
    expect(workflowRunOutcomeKey('other')).toBe('workflow.runs.outcome.UNKNOWN');
  });

  it('projects rows onto one run-time axis and extends unfinished work to now', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          startedAt: '2026-12-30T10:02:00Z',
          endedAt: '2026-12-30T10:04:00Z',
        }),
        step({
          nodeId: 'running',
          startedAt: '2026-12-30T10:08:00Z',
          endedAt: null,
          state: 'RUNNING',
        }),
      ],
      '2026-12-30T10:00:00Z',
      null,
      Date.parse('2026-12-30T10:12:00Z'),
    );

    expect(projection.totalTimeMs).toBe(12 * 60 * 1000);
    expect(projection.rows.map((row) => [row.nodeId, row.leftPercent, row.widthPercent])).toEqual([
      ['translate', 16.666666666666664, 16.666666666666664],
      ['running', 66.66666666666666, 33.33333333333333],
    ]);
    expect(projection.axisTicks).toHaveLength(7);
    expect(projection.axisTicks[0]).toMatchObject({ label: '0s', percent: 0 });
    expect(projection.axisTicks.at(-1)).toMatchObject({ percent: 100 });
  });

  it('derives waits and one row per retry attempt from execution notes', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          startedAt: '2026-12-30T10:00:00Z',
          endedAt: '2026-12-30T10:06:00Z',
          notes: [
            { attempt: 1, event: 'STARTED', at: '2026-12-30T10:00:00Z' },
            {
              attempt: 1,
              event: 'FINISHED',
              at: '2026-12-30T10:01:00Z',
              errorCode: 'AI_TIMEOUT',
            },
            {
              attempt: 1,
              event: 'WAITING',
              at: '2026-12-30T10:01:00Z',
              waitReason: 'MODEL_UNAVAILABLE',
              until: '2026-12-30T10:05:00Z',
            },
            { attempt: 2, event: 'STARTED', at: '2026-12-30T10:05:00Z' },
            { attempt: 2, event: 'FINISHED', at: '2026-12-30T10:06:00Z' },
          ],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:06:00Z',
      Date.parse('2026-12-30T10:06:00Z'),
    );

    expect(projection.rows.map((row) => [row.kind, row.attempt, row.state])).toEqual([
      ['step', 1, 'FAILED'],
      ['wait', 1, 'DONE'],
      ['step', 2, 'DONE'],
    ]);
    expect(projection.rows[1]).toMatchObject({
      waitReasonLabel: 'workflow.runs.waitReason.MODEL_UNAVAILABLE',
      stateLabel: 'workflow.runs.stepState.WAIT_FINISHED',
      stateVariant: 'success',
      until: null,
    });
    expect(projection.rows[0]?.errorCodeLabel).toBe('workflow.runs.reason.AI_TIMEOUT');
  });

  it('marks a wait finished after a later event or when its step is no longer waiting', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          nodeId: 'resumed',
          state: 'WAITING',
          endedAt: null,
          notes: [
            { event: 'WAITING', at: '2026-12-30T10:01:00Z', until: '2026-12-30T10:05:00Z' },
            { event: 'STARTED', at: '2026-12-30T10:05:00Z' },
          ],
        }),
        step({
          nodeId: 'finished-note',
          state: 'WAITING',
          endedAt: null,
          notes: [
            { event: 'WAITING', at: '2026-12-30T10:01:00Z', until: '2026-12-30T10:05:00Z' },
            { event: 'FINISHED', at: '2026-12-30T10:05:00Z' },
          ],
        }),
        step({
          nodeId: 'ended',
          state: 'WAITING',
          endedAt: '2026-12-30T10:06:00Z',
          notes: [{ event: 'WAITING', at: '2026-12-30T10:01:00Z', until: '2026-12-30T10:05:00Z' }],
        }),
        step({
          nodeId: 'completed',
          state: 'DONE',
          endedAt: null,
          notes: [{ event: 'WAITING', at: '2026-12-30T10:01:00Z', until: '2026-12-30T10:05:00Z' }],
        }),
        step({
          nodeId: 'pending',
          state: 'WAITING',
          endedAt: null,
          notes: [{ event: 'WAITING', at: '2026-12-30T10:01:00Z', until: '2026-12-30T10:05:00Z' }],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:10:00Z',
      Date.parse('2026-12-30T10:10:00Z'),
    );

    expect(projection.rows.filter((row) => row.kind === 'wait').map((row) => [
      row.nodeId,
      row.state,
      row.stateLabel,
      row.stateVariant,
      row.until,
    ]))
      .toEqual([
        ['resumed', 'DONE', 'workflow.runs.stepState.WAIT_FINISHED', 'success', null],
        ['finished-note', 'DONE', 'workflow.runs.stepState.WAIT_FINISHED', 'success', null],
        ['ended', 'DONE', 'workflow.runs.stepState.WAIT_FINISHED', 'success', null],
        ['completed', 'DONE', 'workflow.runs.stepState.WAIT_FINISHED', 'success', null],
        ['pending', 'WAITING', 'workflow.runs.stepState.WAITING', 'warning', '2026-12-30T10:05:00Z'],
      ]);
  });

  it('does not invent attempts missing from sparse execution notes', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          startedAt: '2026-12-30T10:05:00Z',
          endedAt: '2026-12-30T10:06:00Z',
          notes: [
            { attempt: 2, event: 'STARTED', at: '2026-12-30T10:05:00Z' },
            { attempt: 2, event: 'FINISHED', at: '2026-12-30T10:06:00Z' },
          ],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:10:00Z',
      Date.parse('2026-12-30T10:10:00Z'),
    );

    expect(projection.rows.map((row) => row.attempt)).toEqual([2]);
  });

  it('closes a wait at the next chronological start or finish note', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          startedAt: '2026-12-30T10:00:00Z',
          endedAt: '2026-12-30T10:08:00Z',
          notes: [
            { attempt: 1, event: 'FINISHED', at: '2026-12-30T10:01:00Z' },
            {
              attempt: 1,
              event: 'WAITING',
              at: '2026-12-30T10:02:00Z',
              waitReason: 'AI_RETRY',
            },
            { attempt: 1, event: 'STARTED', at: '2026-12-30T10:00:00Z' },
            { attempt: 2, event: 'STARTED', at: '2026-12-30T10:05:00Z' },
          ],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:08:00Z',
      Date.parse('2026-12-30T10:08:00Z'),
    );

    expect(projection.rows.find((row) => row.kind === 'wait')).toMatchObject({
      endedAt: '2026-12-30T10:05:00Z',
      durationMs: 3 * 60 * 1000,
    });
  });

  it('totals work, waits, full run time, and failed attempts separately', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          startedAt: '2026-12-30T10:00:00Z',
          endedAt: '2026-12-30T10:07:00Z',
          notes: [
            { attempt: 1, event: 'STARTED', at: '2026-12-30T10:00:00Z' },
            { attempt: 1, event: 'FINISHED', at: '2026-12-30T10:02:00Z', errorCode: 'AI_TIMEOUT' },
            {
              attempt: 1,
              event: 'WAITING',
              at: '2026-12-30T10:02:00Z',
              waitReason: 'AI_RETRY',
            },
            { attempt: 2, event: 'STARTED', at: '2026-12-30T10:05:00Z' },
            { attempt: 2, event: 'FINISHED', at: '2026-12-30T10:07:00Z' },
          ],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:10:00Z',
      Date.parse('2026-12-30T10:10:00Z'),
    );

    expect(projection).toMatchObject({
      workingTimeMs: 4 * 60 * 1000,
      waitingTimeMs: 3 * 60 * 1000,
      totalTimeMs: 10 * 60 * 1000,
      errorCount: 1,
    });
  });

  it('subtracts wait intervals from a step that stayed in one attempt', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({
          startedAt: '2026-12-30T10:00:00Z',
          endedAt: '2026-12-30T10:07:00Z',
          notes: [
            { event: 'WAITING', at: '2026-12-30T10:02:00Z', waitReason: 'AI_RETRY' },
            { event: 'STARTED', at: '2026-12-30T10:05:00Z' },
          ],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:10:00Z',
      Date.parse('2026-12-30T10:10:00Z'),
    );

    expect(projection.workingTimeMs).toBe(4 * 60 * 1000);
    expect(projection.waitingTimeMs).toBe(3 * 60 * 1000);
  });

  it('filters timeline rows to only failures and waits', () => {
    const projection = deriveWorkflowTimeline(
      [
        step({ nodeId: 'done' }),
        step({ nodeId: 'failed', state: 'FAILED', outcome: null }),
        step({
          nodeId: 'wait',
          state: 'RUNNING',
          notes: [
            {
              event: 'WAITING',
              at: '2026-12-30T10:01:00Z',
              waitReason: 'AI_RETRY',
            },
          ],
        }),
      ],
      '2026-12-30T10:00:00Z',
      '2026-12-30T10:02:05Z',
      Date.parse('2026-12-30T10:02:05Z'),
    );

    expect(filterWorkflowTimelineRows(projection.rows, true).map((row) => row.id)).toEqual([
      'failed:attempt:1',
      'wait:wait:0',
    ]);
    expect(filterWorkflowTimelineRows(projection.rows, false)).toEqual(projection.rows);
  });

  it('uses the latest visit state for diagram colors', () => {
    const view = toBpmnRunView([
      step({ state: 'FAILED', outcome: 'fail' }),
      step({ state: 'DONE', outcome: 'success' }),
      step({ nodeId: 'wait', state: 'WAITING' }),
    ]);

    expect(view.markers).toEqual([
      { id: 'translate', marker: 'app-bpmn-run-done' },
      { id: 'wait', marker: 'app-bpmn-run-waiting' },
    ]);
    expect(view.overlays).toEqual([
      { id: 'translate', label: '×2', className: 'app-bpmn-overlay--done' },
    ]);
  });

  it('does not make a successful latest visit red for an earlier error code or review fail', () => {
    const view = toBpmnRunView([
      step({ state: 'DONE', notes: [{ errorCode: 'AI_ERROR' }, { outcome: 'fail' }] }),
      step({ state: 'DONE', outcome: 'success' }),
    ]);

    expect(view.markers).toEqual([{ id: 'translate', marker: 'app-bpmn-run-done' }]);
  });

  it('counts attempts inside one grouped block visit', () => {
    const view = toBpmnRunView([
      step({ notes: [{ attempt: 1 }, { attempt: 2, outcome: 'success' }] }),
    ]);

    expect(view.overlays).toEqual([
      { id: 'translate', label: '×2', className: 'app-bpmn-overlay--done' },
    ]);
  });

  // The backend keeps the same attempt number when a parked step resumes.
  const resumed = () =>
    step({
      state: 'DONE',
      startedAt: '2026-12-30T10:00:00Z',
      endedAt: '2026-12-30T10:25:00Z',
      notes: [
        { seq: 1, event: 'STARTED', attempt: 1, at: '2026-12-30T10:00:01Z' },
        { seq: 2, event: 'WAITING', attempt: 1, at: '2026-12-30T10:02:00Z',
          errorCode: 'ACCOUNT_UNAVAILABLE', waitReason: 'MODEL_UNAVAILABLE' },
        { seq: 3, event: 'STARTED', attempt: 1, at: '2026-12-30T10:20:00Z' },
        { seq: 4, event: 'FINISHED', attempt: 1, at: '2026-12-30T10:25:00Z', outcome: 'success' },
      ],
    });

  it('splits a resumed step into the failed run, the wait and the successful run', () => {
    const projection = deriveWorkflowTimeline(
      [resumed()], '2026-12-30T10:00:00Z', '2026-12-30T10:25:00Z', Date.parse('2026-12-30T11:00:00Z'));

    expect(projection.rows.map((row) => [row.kind, row.state, row.attempt, row.durationMs / 1000])).toEqual([
      ['step', 'FAILED', 1, 120],
      ['wait', 'DONE', 1, 1080],
      ['step', 'DONE', 2, 300],
    ]);
    expect(projection.workingTimeMs).toBe(420_000);
    expect(projection.waitingTimeMs).toBe(1_080_000);
    expect(projection.errorCount).toBe(1);
  });

  it('marks a resumed step as run twice on the diagram', () => {
    expect(toBpmnRunView([resumed()]).overlays).toEqual([
      { id: 'translate', label: '×2', className: 'app-bpmn-overlay--done' },
    ]);
  });
});

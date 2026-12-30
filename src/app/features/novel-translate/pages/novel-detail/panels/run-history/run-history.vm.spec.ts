import { describe, expect, it } from 'vitest';
import { toWorkflowRunHistoryViews } from './run-history.vm';
import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';

const run = (overrides: Partial<WorkflowRunDto> = {}): WorkflowRunDto => ({
  runId: 'r1',
  flowKey: 'translation.chapter',
  version: 3,
  status: 'DONE',
  reason: 'COMPLETED',
  createdAt: '2026-12-30T10:00:00Z',
  finishedAt: '2026-12-30T10:02:05Z',
  waitingReason: null,
  waitingUntil: null,
  ...overrides,
});

describe('run-history.vm', () => {
  it('maps status, date, and duration for drawer rows', () => {
    expect(toWorkflowRunHistoryViews([run()])[0]).toMatchObject({
      durationLabel: '2m 05s',
      statusLabel: 'workflow.runs.status.DONE',
      statusVariant: 'success',
    });
  });

  it('shows an in-progress label when the run has no finish time', () => {
    expect(toWorkflowRunHistoryViews([run({ status: 'RUNNING', finishedAt: null })])[0]?.durationLabel).toBe(
      'workflow.runs.inProgress',
    );
  });

  it('uses the shared translated STOPPED status in the history drawer', () => {
    expect(toWorkflowRunHistoryViews([run({ status: 'STOPPED' })])[0]?.statusLabel).toBe(
      'workflow.runs.status.STOPPED',
    );
  });

  it('maps USER_CANCELLED to the shared run-reason translation key', () => {
    expect(toWorkflowRunHistoryViews([run({ status: 'STOPPED', reason: 'USER_CANCELLED' })])[0]?.reasonLabel).toBe(
      'workflow.runs.reason.USER_CANCELLED',
    );
  });

  it('shows a running run with a wait reason as waiting', () => {
    expect(
      toWorkflowRunHistoryViews([
        run({ status: 'RUNNING', waitingReason: 'MODEL_UNAVAILABLE', finishedAt: null }),
      ])[0]?.statusLabel,
    ).toBe('workflow.runs.status.WAITING');
  });
});

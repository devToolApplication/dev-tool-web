import { describe, expect, it } from 'vitest';
import translations from '../../i18n/features/workflow.i18n.json';
import {
  workflowRunDisplayStatus,
  workflowRunErrorCodeKey,
  workflowRunOutcomeKey,
  workflowRunReasonKey,
  workflowRunStatusKey,
  workflowRunStatusVariant,
  workflowWaitReasonKey,
} from './workflow-run-history.vm';

describe('workflow-run-history.vm', () => {
  it('maps every backend run status and treats running waits as waiting', () => {
    expect(workflowRunStatusKey('DONE')).toBe('workflow.runs.status.DONE');
    expect(workflowRunStatusKey('RUNNING')).toBe('workflow.runs.status.RUNNING');
    expect(workflowRunStatusKey('RUNNING', 'MODEL_UNAVAILABLE')).toBe('workflow.runs.status.WAITING');
    expect(workflowRunStatusKey('STOPPED')).toBe('workflow.runs.status.STOPPED');
    expect(workflowRunStatusKey('FAILED')).toBe('workflow.runs.status.FAILED');
    expect(workflowRunStatusKey('CANCELLED')).toBe('workflow.runs.status.CANCELLED');
    expect(workflowRunStatusKey('UNRECOGNIZED')).toBe('workflow.runs.status.UNKNOWN');
    expect(workflowRunDisplayStatus({ status: 'RUNNING', waitingReason: 'AI_RETRY' })).toBe('WAITING');
    expect(workflowRunStatusVariant('RUNNING', 'AI_RETRY')).toBe('warning');
  });

  it('maps known run and wait reason codes and hides unknown codes', () => {
    const runReasons = [
      'COMPLETED',
      'BLOCKED',
      'ROUNDS_EXCEEDED',
      'FLOW_STOP',
      'PROVIDER_STOP',
      'AI_ERROR',
      'AI_TIMEOUT',
      'UNUSABLE_RESULT',
      'PROVIDER_UNREACHABLE',
      'ENGINE_ERROR',
    ];
    for (const reason of runReasons) {
      expect(workflowRunReasonKey(reason)).toBe(`workflow.runs.reason.${reason}`);
    }
    for (const reason of ['MODEL_UNAVAILABLE', 'AI_RETRY']) {
      expect(workflowWaitReasonKey(reason)).toBe(`workflow.runs.waitReason.${reason}`);
    }

    expect(workflowRunReasonKey('FUTURE_REASON')).toBe('workflow.runs.reason.UNKNOWN');
    expect(workflowWaitReasonKey('FUTURE_WAIT')).toBe('workflow.runs.waitReason.UNKNOWN');
    expect(workflowRunErrorCodeKey('FUTURE_ERROR')).toBe('FUTURE_ERROR');
    expect(workflowRunErrorCodeKey(null)).toBe('workflow.runs.error.UNKNOWN');
    expect(workflowRunErrorCodeKey('MODEL_UNAVAILABLE')).toBe('workflow.runs.waitReason.MODEL_UNAVAILABLE');
  });

  it('maps normal review outcomes without classifying fail as an error', () => {
    expect(workflowRunOutcomeKey('success')).toBe('workflow.runs.outcome.success');
    expect(workflowRunOutcomeKey('fail')).toBe('workflow.runs.outcome.fail');
    expect(workflowRunOutcomeKey('FUTURE_OUTCOME')).toBe('workflow.runs.outcome.UNKNOWN');
  });
});

describe('codes the backend really sends', () => {
  // ai-agent-mcrs BlockStepService.validOutcome and the block contracts.
  it.each(['done', 'pass', 'fail', 'approved', 'rejected', 'blocked', 'unusable'])(
    'names the outcome %s in both languages',
    (outcome) => {
      const key = workflowRunOutcomeKey(outcome);
      expect(key).toBe(`workflow.runs.outcome.${outcome}`);
      for (const language of Object.values(translations as Record<string, Record<string, string>>)) {
        expect(language[key]).toBeTruthy();
      }
    },
  );

  it.each([
    'ACCOUNT_UNAVAILABLE',
    'WORKFLOW_WAIT_EXPIRED',
    'AGENT_OUTPUT_INVALID',
    'AGENT_RUN_FAILED',
    'AGENT_SDK_UNAVAILABLE',
    'SERVICE_RESTARTED',
    'CANCELLED',
    'TIMEOUT',
    'PROVIDER_OVERLOADED',
    'NETWORK_ERROR',
    'CONTEXT_TOO_LONG',
    'MCP_ERROR',
    'MODEL_ERROR',
    'CLI_ERROR',
    'OUTPUT_SCHEMA_INVALID',
    'TASK_ERROR',
  ])('names the error %s in both languages', (code) => {
    const key = workflowRunErrorCodeKey(code);
    expect(key).toBe(`workflow.runs.error.${code}`);
    for (const language of Object.values(translations as Record<string, Record<string, string>>)) {
      expect(language[key]).toBeTruthy();
    }
  });
});

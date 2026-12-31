import type { WorkflowRunDto } from './workflow-run-history.dto';

export type WorkflowRunStatusVariant = 'info' | 'success' | 'warning' | 'danger' | 'muted';

export type WorkflowRunDisplayStatus =
  | 'DONE'
  | 'RUNNING'
  | 'WAITING'
  | 'STOPPED'
  | 'FAILED'
  | 'CANCELLED'
  | 'UNKNOWN';

const STATUS_KEYS: Readonly<Record<WorkflowRunDisplayStatus, string>> = {
  DONE: 'workflow.runs.status.DONE',
  RUNNING: 'workflow.runs.status.RUNNING',
  WAITING: 'workflow.runs.status.WAITING',
  STOPPED: 'workflow.runs.status.STOPPED',
  FAILED: 'workflow.runs.status.FAILED',
  CANCELLED: 'workflow.runs.status.CANCELLED',
  UNKNOWN: 'workflow.runs.status.UNKNOWN',
};

const STATUS_VARIANTS: Readonly<Record<WorkflowRunDisplayStatus, WorkflowRunStatusVariant>> = {
  DONE: 'success',
  RUNNING: 'info',
  WAITING: 'warning',
  STOPPED: 'warning',
  FAILED: 'danger',
  CANCELLED: 'muted',
  UNKNOWN: 'muted',
};

const KNOWN_STATUSES = new Set<WorkflowRunDisplayStatus>([
  'DONE',
  'RUNNING',
  'WAITING',
  'STOPPED',
  'FAILED',
  'CANCELLED',
]);

const RUN_REASON_KEYS = new Set([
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
  'USER_CANCELLED',
]);

const WAIT_REASON_KEYS = new Set(['MODEL_UNAVAILABLE', 'AI_RETRY']);
const OUTCOME_KEYS = new Set([
  'success',
  'done',
  'pass',
  'fail',
  'approved',
  'rejected',
  'blocked',
  'unusable',
]);
const ERROR_KEYS = new Set([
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
]);

export function workflowRunDisplayStatus(
  run: Pick<WorkflowRunDto, 'status' | 'waitingReason'>,
): WorkflowRunDisplayStatus {
  if (run.status === 'RUNNING' && run.waitingReason) return 'WAITING';
  if (run.status === 'COMPLETED') return 'DONE';
  return KNOWN_STATUSES.has(run.status as WorkflowRunDisplayStatus)
    ? (run.status as WorkflowRunDisplayStatus)
    : 'UNKNOWN';
}

export function workflowRunStatusKey(status: string, waitingReason: string | null = null): string {
  return STATUS_KEYS[workflowRunDisplayStatus({ status, waitingReason })];
}

export function workflowRunStatusVariant(
  status: string,
  waitingReason: string | null = null,
): WorkflowRunStatusVariant {
  return STATUS_VARIANTS[workflowRunDisplayStatus({ status, waitingReason })];
}

export function workflowRunReasonKey(reason: string | null | undefined): string {
  return reason && RUN_REASON_KEYS.has(reason)
    ? `workflow.runs.reason.${reason}`
    : 'workflow.runs.reason.UNKNOWN';
}

export function workflowWaitReasonKey(reason: string | null | undefined): string {
  return reason && WAIT_REASON_KEYS.has(reason)
    ? `workflow.runs.waitReason.${reason}`
    : 'workflow.runs.waitReason.UNKNOWN';
}

export function workflowRunOutcomeKey(outcome: string | null | undefined): string {
  return outcome && OUTCOME_KEYS.has(outcome)
    ? `workflow.runs.outcome.${outcome}`
    : 'workflow.runs.outcome.UNKNOWN';
}

export function workflowRunErrorCodeKey(errorCode: string | null | undefined): string {
  if (!errorCode) return 'workflow.runs.error.UNKNOWN';
  if (WAIT_REASON_KEYS.has(errorCode)) return workflowWaitReasonKey(errorCode);
  if (RUN_REASON_KEYS.has(errorCode)) return workflowRunReasonKey(errorCode);
  return ERROR_KEYS.has(errorCode)
    ? `workflow.runs.error.${errorCode}`
    : 'workflow.runs.error.UNKNOWN';
}

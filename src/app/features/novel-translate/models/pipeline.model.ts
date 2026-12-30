export type PipelineWorkflow =
  | 'TRANSLATE'
  | 'QA'
  | 'MEANING'
  | 'STYLE'
  | 'EDIT'
  | 'MEMORY_EXTRACT'
  | 'CONTEXT'
  | 'SUMMARY'
  | 'RELATIONS'
  | 'EVENTS'
  | 'TERMS'
  | 'NARRATE';
export type PipelineJobStatus = 'PENDING' | 'RUNNING' | 'PASSED' | 'FAILED' | 'BLOCKED' | 'TIMEOUT';

export const TERMINAL_JOB_STATUSES: readonly PipelineJobStatus[] = [
  'PASSED',
  'FAILED',
  'BLOCKED',
  'TIMEOUT',
];

export interface PipelineJob {
  readonly workflow: PipelineWorkflow;
  readonly status: PipelineJobStatus;
}

export interface PipelineStatus {
  readonly pipelineId: string;
  readonly jobs: readonly PipelineJob[];
}

export function isPipelineTerminal(status: PipelineStatus): boolean {
  return (
    status.jobs.length > 0 && status.jobs.every((j) => TERMINAL_JOB_STATUSES.includes(j.status))
  );
}

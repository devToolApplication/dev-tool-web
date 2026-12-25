import type { JobRunStatus } from '../../../models/job-config.model';

export interface JobRunsQuery {
  readonly page: number;
  readonly size: number;
  readonly status: JobRunStatus | null;
}

export function queryForStatusChange(
  query: JobRunsQuery,
  status: JobRunStatus | null,
): JobRunsQuery {
  return { page: 0, size: query.size, status };
}

export function isCurrentJobRunsResponse(
  requestId: number,
  latestRequestId: number,
  requestedCode: string,
  currentCode: string | null,
): boolean {
  return requestId === latestRequestId && requestedCode === currentCode;
}

import { HttpErrorResponse } from '@angular/common/http';
import { ApiEnvelopeError, extractErrorMessage } from '@core/http/error-message';

type WorkflowErrorAction = 'read' | 'write';

function statusOf(error: unknown): number | null {
  return error instanceof HttpErrorResponse || error instanceof ApiEnvelopeError ? error.status : null;
}

export function workflowErrorMessage(error: unknown, action: WorkflowErrorAction, fallback: string): string {
  const status = statusOf(error);
  if (status === 401) return 'workflow.error.unauthorized';
  if (status === 403) return action === 'write' ? 'workflow.error.writeForbidden' : 'workflow.error.readForbidden';
  if (status === 0) return 'workflow.error.network';
  return extractErrorMessage(error) ?? fallback;
}

import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { ApiEnvelopeError } from '@core/http/error-message';
import { workflowErrorMessage } from './workflow-error-message';

describe('workflowErrorMessage', () => {
  it('uses localized authentication messages for backend authorization failures', () => {
    expect(workflowErrorMessage(new HttpErrorResponse({ status: 401 }), 'read', 'fallback'))
      .toBe('workflow.error.unauthorized');
    expect(workflowErrorMessage(new HttpErrorResponse({ status: 403 }), 'read', 'fallback'))
      .toBe('workflow.error.readForbidden');
    expect(workflowErrorMessage(new HttpErrorResponse({ status: 403 }), 'write', 'fallback'))
      .toBe('workflow.error.writeForbidden');
  });

  it('uses an actionable network message for unavailable API requests', () => {
    expect(workflowErrorMessage(new HttpErrorResponse({ status: 0 }), 'write', 'fallback'))
      .toBe('workflow.error.network');
  });

  it('keeps backend validation details and falls back when none exist', () => {
    const validationError = new HttpErrorResponse({
      status: 422,
      error: { errorMessage: 'Workflow diagram is invalid' },
    });
    expect(workflowErrorMessage(validationError, 'write', 'fallback')).toBe('Workflow diagram is invalid');
    expect(workflowErrorMessage(new ApiEnvelopeError('UNKNOWN', null, 500, null), 'read', 'fallback'))
      .toBe('fallback');
  });
});

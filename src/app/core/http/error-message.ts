import { HttpErrorResponse } from '@angular/common/http';
import { BaseResponse } from './base-response.model';

export class ApiEnvelopeError<T = unknown> extends Error {
  constructor(
    readonly errorCode: string | null,
    readonly errorMessage: string | null,
    readonly status: number | null,
    readonly data: T | null,
  ) {
    super(errorMessage ?? errorCode ?? 'API error');
    this.name = 'ApiEnvelopeError';
  }
}

/** Lấy `data` của envelope; ném ApiEnvelopeError khi có errorCode hoặc thiếu data. */
export function unwrapData<T>(response: BaseResponse<T>): T {
  if (response.errorCode || response.data === undefined || response.data === null) {
    throw new ApiEnvelopeError<T>(
      response.errorCode ?? null,
      response.errorMessage ?? null,
      response.status ?? null,
      response.data ?? null,
    );
  }
  return response.data;
}

function envelopeOf(error: unknown): { errorCode?: string; errorMessage?: string } | null {
  if (error instanceof HttpErrorResponse && error.error && typeof error.error === 'object') {
    return error.error as { errorCode?: string; errorMessage?: string };
  }
  return null;
}

export function extractErrorMessage(error: unknown): string | null {
  if (error instanceof ApiEnvelopeError) {
    return error.errorMessage;
  }
  return envelopeOf(error)?.errorMessage ?? null;
}

export function extractErrorCode(error: unknown): string | null {
  if (error instanceof ApiEnvelopeError) {
    return error.errorCode;
  }
  return envelopeOf(error)?.errorCode ?? null;
}

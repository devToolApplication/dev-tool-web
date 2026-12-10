import type { AiJobStatus, AiJobType } from '../status';
import type { AiJobTarget } from './ai-job-target';

export interface AiJobUsage {
  readonly apiCalls: number;
  readonly backtests: number;
}

export interface AiJob {
  readonly id: string;
  readonly type: AiJobType;
  readonly target: AiJobTarget;
  readonly targetKey: string;
  readonly note: string | null;
  readonly status: AiJobStatus;
  readonly limits: AiJobUsage;
  readonly usage: AiJobUsage;
  readonly lastStep: string | null;
  readonly resultLinks: readonly { readonly kind: string; readonly ref: string }[];
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly createdBy: string | null;
  readonly createdAt: string;
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
}

export interface AiJobCall {
  readonly seq: number;
  readonly at: string;
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly elapsedMs: number;
  readonly summary: string;
  readonly rejectedCode: string | null;
  readonly rejectedReason: string | null;
}

export interface AiJobSearchCriteria {
  type?: AiJobType | null;
  status?: AiJobStatus | null;
  /** Chỉ lấy job tạo trong N ngày gần nhất. */
  days?: number | null;
  page?: number;
  size?: number;
}

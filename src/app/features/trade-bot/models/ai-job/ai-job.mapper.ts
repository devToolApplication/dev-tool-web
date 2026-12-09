import { AI_JOB_STATUS, AI_JOB_TYPE, oneOf } from '../status';
import type { AiJobStatus, AiJobType } from '../status';
import type { AiJob, AiJobCall } from './ai-job.model';

type Rec = Record<string, any>;
const n = (v: unknown): number => (typeof v === 'number' ? v : 0);
const s = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export function toAiJob(d: Rec): AiJob {
  return {
    id: String(d['id'] ?? d['_id']),
    type: (oneOf(AI_JOB_TYPE, d['type']) ?? 'REVIEW_RUN') as AiJobType,
    target: d['target'] ?? {},
    targetKey: String(d['targetKey'] ?? ''),
    note: s(d['note']),
    status: (oneOf(AI_JOB_STATUS, d['status']) ?? 'QUEUED') as AiJobStatus,
    limits: { apiCalls: n(d['limits']?.['apiCalls']), backtests: n(d['limits']?.['backtests']) },
    usage: { apiCalls: n(d['usage']?.['apiCalls']), backtests: n(d['usage']?.['backtests']) },
    lastStep: s(d['lastStep']),
    resultLinks: d['resultLinks'] ?? [],
    errorCode: s(d['errorCode']),
    errorMessage: s(d['errorMessage']),
    createdBy: s(d['createdBy']?.['name']),
    createdAt: String(d['createdAt'] ?? ''),
    startedAt: s(d['startedAt']),
    finishedAt: s(d['finishedAt']),
  };
}

export function toAiJobCall(d: Rec): AiJobCall {
  return {
    seq: n(d['seq']),
    at: String(d['at'] ?? ''),
    method: String(d['method'] ?? ''),
    path: String(d['path'] ?? ''),
    status: n(d['status']),
    elapsedMs: n(d['elapsedMs']),
    summary: String(d['summary'] ?? ''),
    rejectedCode: s(d['rejected']?.['code']),
    rejectedReason: s(d['rejected']?.['reason']) ?? s(d['rejected']?.['message']),
  };
}

import { AI_JOB_STATUS, AI_JOB_TYPE, oneOf } from '../status';
import type { AiJobStatus, AiJobType } from '../status';
import type { AiJob, AiJobCall } from './ai-job.model';
import type { AiJobTarget } from './ai-job-target';
import { dto, list } from '../dto';
import type { Dto } from '../dto';

type Rec = Dto;

/** Đích job từ API: chỉ giữ các trường đã biết, sai kiểu thì bỏ. */
function toTarget(v: unknown): AiJobTarget {
  const t = dto(v);
  return {
    ...(typeof t['runId'] === 'string' ? { runId: t['runId'] } : {}),
    ...(Array.isArray(t['threadIds']) ? { threadIds: t['threadIds'].filter((x): x is string => typeof x === 'string') } : {}),
    ...(t['scope'] === 'ALL_AWAITING' ? { scope: 'ALL_AWAITING' as const } : {}),
    ...(typeof t['runA'] === 'string' ? { runA: t['runA'] } : {}),
    ...(typeof t['runB'] === 'string' ? { runB: t['runB'] } : {}),
    ...(t['kind'] === 'RULE' || t['kind'] === 'SETUP' ? { kind: t['kind'] } : {}),
    ...(typeof t['description'] === 'string' ? { description: t['description'] } : {}),
    ...(typeof t['idea'] === 'string' ? { idea: t['idea'] } : {}),
  };
}
const n = (v: unknown): number => (typeof v === 'number' ? v : 0);
const s = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export function toAiJob(d: Rec): AiJob {
  return {
    id: String(d['id'] ?? d['_id']),
    type: (oneOf(AI_JOB_TYPE, d['type']) ?? 'REVIEW_RUN') as AiJobType,
    target: toTarget(d['target']),
    targetKey: String(d['targetKey'] ?? ''),
    note: s(d['note']),
    status: (oneOf(AI_JOB_STATUS, d['status']) ?? 'QUEUED') as AiJobStatus,
    limits: { apiCalls: n(dto(d['limits'])['apiCalls']), backtests: n(dto(d['limits'])['backtests']) },
    usage: { apiCalls: n(dto(d['usage'])['apiCalls']), backtests: n(dto(d['usage'])['backtests']) },
    lastStep: s(d['lastStep']),
    resultLinks: list<{ kind: string; ref: string }>(d['resultLinks']),
    errorCode: s(d['errorCode']),
    errorMessage: s(d['errorMessage']),
    createdBy: s(dto(d['createdBy'])['name']),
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
    rejectedCode: s(dto(d['rejected'])['code']),
    rejectedReason: s(dto(d['rejected'])['reason']) ?? s(dto(d['rejected'])['message']),
  };
}

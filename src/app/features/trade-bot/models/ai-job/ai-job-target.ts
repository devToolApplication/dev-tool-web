import type { AiJobType } from '../status';

/** Đích của job: mỗi loại job dùng một nhóm trường (REVIEW_RUN: runId; REPLY_THREADS: threadIds hoặc scope; COMPARE_RUNS: runA/runB; DRAFT_RULE; EXPLORE_IDEA). */
export interface AiJobTarget {
  readonly runId?: string;
  readonly threadIds?: readonly string[];
  readonly scope?: 'ALL_AWAITING';
  readonly runA?: string;
  readonly runB?: string;
  readonly kind?: 'RULE' | 'SETUP';
  readonly description?: string;
  readonly baseRef?: string | null;
  readonly idea?: string;
  readonly budget?: number | null;
  readonly universe?: readonly string[];
  readonly timeframes?: readonly string[];
}

/** Khoá đích của job, đúng quy ước `AiJobTargetKey` của backend (một job đang chạy cho mỗi khoá). */
export function targetKey(type: AiJobType, target: AiJobTarget): string {
  switch (type) {
    case 'REVIEW_RUN':
      return `REVIEW_RUN:${target.runId}`;
    case 'REPLY_THREADS': {
      if (target.scope === 'ALL_AWAITING') return 'REPLY_THREADS:ALL_AWAITING';
      const ids = [...(target.threadIds ?? [])].sort();
      return `REPLY_THREADS:${ids.join(',')}`;
    }
    case 'COMPARE_RUNS':
      return `COMPARE_RUNS:${target.runA}:${target.runB}`;
    case 'DRAFT_RULE':
      return `DRAFT_RULE:${target.kind}:${hash(target.description ?? '')}`;
    case 'EXPLORE_IDEA':
      return `EXPLORE_IDEA:${hash(target.idea ?? '')}`;
    case 'CHAT_SESSION':
      return 'CHAT_SESSION';
  }
}

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

/** Quyền cần cho mỗi loại job (security.md §14). */
export const AI_JOB_PERMISSION: Record<AiJobType, 'TRADE_BOT_RUNTIME_OPERATE' | 'TRADE_BOT_CONFIG_WRITE'> = {
  REVIEW_RUN: 'TRADE_BOT_RUNTIME_OPERATE',
  REPLY_THREADS: 'TRADE_BOT_RUNTIME_OPERATE',
  COMPARE_RUNS: 'TRADE_BOT_RUNTIME_OPERATE',
  DRAFT_RULE: 'TRADE_BOT_CONFIG_WRITE',
  EXPLORE_IDEA: 'TRADE_BOT_CONFIG_WRITE',
  CHAT_SESSION: 'TRADE_BOT_CONFIG_WRITE',
};

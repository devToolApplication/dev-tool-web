import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';

export interface StatusMeta {
  readonly labelKey: string;
  readonly variant: BadgeVariant;
}

export const SETUP_STATUS = ['DRAFT', 'APPROVED', 'DISABLED'] as const;
export type SetupStatus = (typeof SETUP_STATUS)[number];
export const SETUP_STATUS_META: Record<SetupStatus, StatusMeta> = {
  DRAFT: { labelKey: 'tradeBot.setupStatus.DRAFT', variant: 'neutral' },
  APPROVED: { labelKey: 'tradeBot.setupStatus.APPROVED', variant: 'success' },
  DISABLED: { labelKey: 'tradeBot.setupStatus.DISABLED', variant: 'danger' },
};

export const RUN_MODE = ['QUICK', 'WALK_FORWARD'] as const;
export type RunMode = (typeof RUN_MODE)[number];

export const RUN_STATUS = ['QUEUED', 'RUNNING', 'DONE', 'FAILED', 'CANCELLED'] as const;
export type RunStatus = (typeof RUN_STATUS)[number];
export const RUN_STATUS_META: Record<RunStatus, StatusMeta> = {
  QUEUED: { labelKey: 'tradeBot.runStatus.QUEUED', variant: 'neutral' },
  RUNNING: { labelKey: 'tradeBot.runStatus.RUNNING', variant: 'info' },
  DONE: { labelKey: 'tradeBot.runStatus.DONE', variant: 'success' },
  FAILED: { labelKey: 'tradeBot.runStatus.FAILED', variant: 'danger' },
  CANCELLED: { labelKey: 'tradeBot.runStatus.CANCELLED', variant: 'neutral' },
};

export const THREAD_STATUS = ['AWAITING_AI', 'AI_REPLIED', 'RESOLVED'] as const;
export type ThreadStatus = (typeof THREAD_STATUS)[number];
export const THREAD_STATUS_META: Record<ThreadStatus, StatusMeta> = {
  AWAITING_AI: { labelKey: 'tradeBot.threadStatus.AWAITING_AI', variant: 'warning' },
  AI_REPLIED: { labelKey: 'tradeBot.threadStatus.AI_REPLIED', variant: 'ai' },
  RESOLVED: { labelKey: 'tradeBot.threadStatus.RESOLVED', variant: 'neutral' },
};

export const ANCHOR_TYPE = ['RUN', 'REVIEW_ITEM', 'LOSS_GROUP', 'TRADE', 'WINDOW', 'INSTRUMENT'] as const;
export type AnchorType = (typeof ANCHOR_TYPE)[number];

export const EVIDENCE_TYPE = ['TRADES_FILTER', 'LOSS_GROUP', 'TRADE', 'WINDOW', 'INSTRUMENT', 'CHART_RANGE'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPE)[number];

export const REVIEW_CHANGE = ['NEW', 'EDITED', 'UNCHANGED'] as const;
export type ReviewChange = (typeof REVIEW_CHANGE)[number];
export const REVIEW_CHANGE_META: Record<ReviewChange, StatusMeta> = {
  NEW: { labelKey: 'tradeBot.reviewChange.NEW', variant: 'success' },
  EDITED: { labelKey: 'tradeBot.reviewChange.EDITED', variant: 'warning' },
  UNCHANGED: { labelKey: 'tradeBot.reviewChange.UNCHANGED', variant: 'neutral' },
};

export const AI_ASSESSMENT = ['SUPPORTED', 'PARTIAL', 'NOT_SUPPORTED'] as const;
export type AiAssessment = (typeof AI_ASSESSMENT)[number];

export const AI_JOB_TYPE = ['REVIEW_RUN', 'REPLY_THREADS', 'COMPARE_RUNS', 'DRAFT_RULE', 'EXPLORE_IDEA', 'CHAT_SESSION'] as const;
export type AiJobType = (typeof AI_JOB_TYPE)[number];

export const AI_JOB_STATUS = ['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'STOPPED', 'TIMED_OUT'] as const;
export type AiJobStatus = (typeof AI_JOB_STATUS)[number];
export const AI_JOB_STATUS_META: Record<AiJobStatus, StatusMeta> = {
  QUEUED: { labelKey: 'tradeBot.aiJobStatus.QUEUED', variant: 'neutral' },
  RUNNING: { labelKey: 'tradeBot.aiJobStatus.RUNNING', variant: 'ai' },
  SUCCEEDED: { labelKey: 'tradeBot.aiJobStatus.SUCCEEDED', variant: 'success' },
  FAILED: { labelKey: 'tradeBot.aiJobStatus.FAILED', variant: 'danger' },
  STOPPED: { labelKey: 'tradeBot.aiJobStatus.STOPPED', variant: 'neutral' },
  TIMED_OUT: { labelKey: 'tradeBot.aiJobStatus.TIMED_OUT', variant: 'warning' },
};
export const AI_JOB_ACTIVE: readonly AiJobStatus[] = ['QUEUED', 'RUNNING'];

/** Ép giá trị lạ về một giá trị trong union, hoặc `null` nếu không hợp lệ. */
export function oneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  return typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : null;
}

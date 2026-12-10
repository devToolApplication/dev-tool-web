import type { RunStatus } from '../status';

export const OPS_SECTIONS = ['websocket', 'sync', 'backfill', 'queue'] as const;
export type OpsSection = (typeof OPS_SECTIONS)[number];

export type OpsSeverity = 'error' | 'warning';
export type OpsWsState = 'OK' | 'SLOW' | 'DOWN';

export interface OpsIssue {
  readonly severity: OpsSeverity;
  readonly area: OpsSection | 'ai';
  readonly message: string;
}

export interface OpsPoint {
  readonly time: number;
  readonly value: number;
}

export interface OpsWebsocket {
  readonly state: OpsWsState;
  readonly connections: number;
  readonly streams: number;
  readonly reconnects24h: number;
  readonly latencyP95Ms: number;
  readonly staleSymbols: readonly string[];
}

export interface OpsSync {
  readonly lastSyncAt: number | null;
  readonly failing: readonly { readonly symbol: string; readonly error: string }[];
  readonly weightUsed: number;
  readonly weightLimit: number;
  readonly rateLimit429: number;
  readonly rateLimit418: number;
}

export interface OpsBackfillItem {
  readonly symbol: string;
  readonly monthsDone: number;
  readonly monthsTotal: number;
}

export interface OpsQueueItem {
  readonly runId: string;
  readonly position: number;
  readonly setupCode: string;
  readonly status: RunStatus;
  readonly createdBy: string;
  readonly byAi: boolean;
  readonly etaSec: number | null;
}

export interface OpsFailedRun {
  readonly runId: string;
  readonly setupCode: string;
  readonly errorMessage: string;
  readonly at: number;
}

/** `GET /admin/ops/overview`: mỗi khối có thể thiếu nếu `sectionErrors[khối]` có lỗi. */
export interface OpsOverview {
  readonly updatedAt: number;
  readonly issues: readonly OpsIssue[];
  readonly websocket: OpsWebsocket | null;
  readonly sync: OpsSync | null;
  readonly backfill: readonly OpsBackfillItem[] | null;
  readonly queue: readonly OpsQueueItem[] | null;
  readonly recentFailed: readonly OpsFailedRun[];
  readonly wsLatencySeries: readonly OpsPoint[];
  readonly weightSeries: readonly OpsPoint[];
  /** Mili-giây các lần bị 429/418. */
  readonly rateLimitEvents: readonly number[];
  readonly sectionErrors: Readonly<Partial<Record<OpsSection, string>>>;
}

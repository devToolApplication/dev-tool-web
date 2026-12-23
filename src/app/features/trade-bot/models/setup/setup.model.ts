import type { RunMode, RunStatus, SetupStatus } from '../status';

export interface FailedCheck {
  readonly name: string;
  readonly threshold: number | null;
  readonly actual: number | null;
}

export interface DeltaVsPrevious {
  readonly cagrPct: number;
  readonly maxDrawdownPct: number;
}

export interface LatestRunSummary {
  readonly runId: string;
  readonly version: number;
  readonly mode: RunMode;
  readonly status: RunStatus;
  readonly pass: boolean | null;
  readonly progressPct: number | null;
  readonly failedChecks: readonly FailedCheck[];
  readonly cagrPct: number | null;
  readonly maxDrawdownPct: number | null;
  readonly profitableInstrumentsPct: number | null;
  readonly totalTrades: number | null;
  readonly deltaVsPrevious: DeltaVsPrevious | null;
}

export interface SetupRow {
  readonly code: string;
  readonly side: 'BUY' | 'SELL';
  readonly status: SetupStatus;
  readonly approvedVersion: number | null;
  readonly latestVersion: number;
  readonly latestRun: LatestRunSummary | null;
  readonly live30d: { readonly signals: number; readonly totalR: number } | null;
  readonly threadsAwaitingAi: number;
}

export interface SetupCounts {
  readonly approved: number;
  readonly total: number;
  readonly latestPass: number;
  readonly live30Signals: number;
  readonly live30R: number;
  readonly awaitingAiThreads: number;
}

export interface SetupSearchCriteria {
  status?: SetupStatus | null;
  verdict?: 'PASS' | 'FAIL' | null;
  side?: 'BUY' | 'SELL' | null;
  awaitingAi?: boolean | null;
  q?: string | null;
  sort?: string | null;
  page?: number;
  size?: number;
}

export interface SetupVersion {
  readonly version: number;
  readonly status: SetupStatus;
  readonly changeSummary: string | null;
  readonly createdAt: string | null;
  readonly bestRun: { readonly runId: string; readonly cagrPct: number | null } | null;
  readonly liveParams: Readonly<Record<string, number | string>> | null;
  readonly approvedRunId: string | null;
}

export interface SetupDetail {
  readonly code: string;
  readonly side: 'BUY' | 'SELL';
  readonly status: SetupStatus;
  readonly approvedVersion: number | null;
  readonly latestVersion: number;
  readonly spec: Readonly<Record<string, unknown>>;
}

export interface LiveVsBacktestRow {
  readonly metric: string;
  readonly live: number | null;
  readonly outOfSample: number | null;
}

export interface LiveVsBacktest {
  readonly signals: number;
  readonly rows: readonly LiveVsBacktestRow[];
}

export interface ValidationIssue {
  readonly field: string;
  readonly message: string;
  readonly code?: string;
}

/** Kết quả kiểm tra hợp lệ của BE: số nến warmup và các fact rule tạo ra. */
export interface SetupCheck {
  readonly warmupBars: number;
  readonly facts: readonly string[];
}

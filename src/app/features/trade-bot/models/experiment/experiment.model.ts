export type ExperimentStatus = 'OPEN' | 'CLOSED';

export interface ExperimentBudget {
  readonly maxRuns: number;
  readonly used: number;
  readonly maxConcurrent: number;
}

export interface Experiment {
  readonly id: string;
  readonly title: string;
  readonly intent: string;
  readonly status: ExperimentStatus;
  readonly budget: ExperimentBudget;
  /** `null` khi API chưa trả số run của phiên. */
  readonly runsSummary: { readonly pass: number; readonly running: number; readonly total: number } | null;
  readonly createdAt: string;
  /** Job `EXPLORE_IDEA` đang chạy cho phiên này, nếu có. */
  readonly activeJobId: string | null;
}

export interface ExperimentNote {
  readonly at: string;
  readonly text: string;
}

export interface DraftSetupRef {
  readonly code: string;
  readonly version: number;
}

export interface WalkForwardConfig {
  readonly trainMonths: number;
  readonly testMonths: number;
  readonly stepMonths: number;
  readonly mode: string;
}

export interface ExperimentDetail extends Experiment {
  readonly criteria: Readonly<Record<string, unknown>> | null;
  readonly walkForward: WalkForwardConfig | null;
  /** `null` khi API chưa trả ghi chú: khối ghi chú bị ẩn. */
  readonly notes: readonly ExperimentNote[] | null;
  /** `null` khi API chưa trả danh sách setup nháp: khối đó bị ẩn. */
  readonly draftSetups: readonly DraftSetupRef[] | null;
}

export interface LeaderboardRow {
  readonly runId: string;
  readonly setupCode: string;
  readonly version: number;
  readonly mode: string;
  readonly calmar: number | null;
  readonly cagrPct: number | null;
  readonly maxDrawdownPct: number | null;
  readonly profitablePct: number | null;
  readonly pass: boolean;
  /** Mã các check không đạt (để biết vì sao chưa tốt). */
  readonly failedChecks: readonly string[];
}

export interface ExperimentSearchCriteria {
  status?: ExperimentStatus | null;
  page?: number;
  size?: number;
}

export const EXPERIMENT_BUDGET_MIN = 1;
export const EXPERIMENT_BUDGET_MAX = 200;
export const EXPERIMENT_BUDGET_DEFAULT = 50;

import type { RunMode, RunStatus } from '../status';

export type CheckOp = 'LTE' | 'GTE';

export interface RunCheck {
  readonly key: string;
  readonly value: number | null;
  readonly threshold: number | null;
  readonly op: CheckOp;
  /** Kết luận của máy chủ; thiếu thì web tự so với ngưỡng. */
  readonly pass?: boolean | null;
}

export interface RunSummary {
  readonly cagrPct: number | null;
  readonly maxDrawdownPct: number | null;
  readonly profitableInstrumentsPct: number | null;
  readonly totalTrades: number | null;
  readonly expectancyR: number | null;
  readonly paramStability: number | null;
}

export interface Run {
  readonly runId: string;
  readonly setupCode: string;
  readonly version: number;
  readonly mode: RunMode;
  readonly status: RunStatus;
  readonly pass: boolean | null;
  readonly progressPct: number | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly instrumentCount: number | null;
  readonly paramSetCount: number | null;
  readonly finishedAt: string | null;
  readonly checks: readonly RunCheck[];
  readonly summary: RunSummary | null;
  /** Số liệu chi tiết nằm trong `Summary` của `GET /runs/{id}` (không có endpoint metrics riêng). */
  readonly metrics: RunMetrics | null;
  readonly instrumentStats: readonly InstrumentStat[];
  readonly errorMessage: string | null;
}

export interface RunSearchCriteria {
  setupCode?: string | null;
  mode?: RunMode | null;
  status?: RunStatus | null;
  page?: number;
  size?: number;
}

export interface CurvePoint {
  readonly t: string;
  readonly equity: number;
  readonly drawdownPct: number;
}

export interface YearRow {
  readonly year: number;
  readonly trades: number;
  readonly totalR: number | null;
  readonly returnPct: number;
}

export interface WindowRow {
  readonly window: string;
  readonly from: string;
  readonly to: string;
  readonly returnPct: number;
  readonly trades: number;
}

export interface StabilityRow {
  readonly param: string;
  readonly chosen: number | string;
  readonly stability: number;
}

export interface ExitReasonRow {
  readonly reason: string;
  readonly count: number;
  readonly sharePct: number;
}

export interface RunMetrics {
  readonly curve: readonly CurvePoint[];
  readonly byYear: readonly YearRow[];
  readonly byWindow: readonly WindowRow[];
  readonly stability: readonly StabilityRow[];
  readonly exitReasons: readonly ExitReasonRow[];
}

export interface InstrumentStat {
  readonly instrumentId: string;
  readonly trades: number;
  readonly winRatePct: number;
  readonly avgR: number;
  readonly totalR: number;
}

export interface Trade {
  readonly tradeNo: number;
  readonly instrumentId: string;
  readonly side: 'BUY' | 'SELL';
  readonly entryAt: string;
  readonly exitAt: string;
  readonly entryPrice: number;
  readonly exitPrice: number;
  readonly sl: number;
  readonly tp: number | null;
  readonly r: number;
  readonly exitReason: string;
  readonly barsHeld: number;
}

export interface TradeGroup {
  readonly dimension: string;
  readonly bucket: string;
  readonly label: string;
  readonly count: number | null;
}

export interface TradeDetail extends Trade {
  readonly mfeR: number | null;
  readonly maeR: number | null;
  readonly groups: readonly TradeGroup[];
}

export interface TradeSearchCriteria {
  instrument?: string | null;
  exitReason?: string | null;
  window?: string | null;
  year?: number | null;
  minR?: number | null;
  maxR?: number | null;
  dimension?: string | null;
  bucket?: string | null;
  page?: number;
  size?: number;
}

export interface LossGroup {
  readonly bucket: string;
  readonly label: string;
  readonly count: number;
  readonly winRatePct: number;
  readonly avgR: number;
  readonly totalR: number;
  readonly shareOfLossesPct: number;
}

export interface LossDimension {
  readonly dimension: string;
  readonly groups: readonly LossGroup[];
}

export interface LossFinding {
  readonly dimension: string;
  readonly bucket: string;
  readonly trades: number;
  readonly avgR: number;
  readonly overallAvgR: number;
}

export interface LossAnalysis {
  readonly dimensions: readonly LossDimension[];
  readonly findings: readonly LossFinding[];
}

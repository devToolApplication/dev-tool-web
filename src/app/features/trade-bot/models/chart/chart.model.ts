export type ChartTf = 'M15' | 'H1' | 'H4' | 'D1';
export const CHART_TFS: readonly ChartTf[] = ['M15', 'H1', 'H4', 'D1'];
export const CHART_TF_MS: Record<ChartTf, number> = { M15: 900_000, H1: 3_600_000, H4: 14_400_000, D1: 86_400_000 };
/** Mỗi lần tải tối đa 5000 nến; cache tối đa 20 cặp (coin, khung). */
export const CHART_MAX_BARS = 5000;
export const CHART_CACHE_PAIRS = 20;
export const CHART_INITIAL_BARS = 600;
export const LIVE_STALE_MS = 15_000;

export type TradeOutcome = 'all' | 'win' | 'loss';
export type LayerId = 'trades' | 'signals' | 'zones' | 'ma' | 'windows' | 'live';
export type PaneId = 'rsi' | 'volume';

export interface RunTradeMark {
  readonly tradeNo: number;
  readonly instrumentId: string;
  readonly entryTime: number;
  readonly side: 'BUY' | 'SELL';
  readonly exitReason: string;
  readonly r: number;
}

export interface WalkWindow {
  readonly index: number;
  readonly trainFrom: number;
  readonly trainTo: number;
  readonly testFrom: number;
  readonly testTo: number;
}

export interface RunChartOverlays {
  readonly trades: readonly RunTradeMark[];
  readonly windows: readonly WalkWindow[];
}

export interface IndicatorPoint {
  readonly t: number;
  readonly v: number;
}

export interface ChartIndicators {
  readonly rsi: readonly IndicatorPoint[];
  readonly ma: readonly IndicatorPoint[];
}

export interface SignalMark {
  readonly id: string;
  readonly time: number;
  readonly side: 'BUY' | 'SELL';
  readonly setupCode: string;
}

export interface ZoneBand {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly top: number;
  readonly bottom: number;
}

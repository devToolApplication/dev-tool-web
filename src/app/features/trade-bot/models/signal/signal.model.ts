export const SIGNAL_STATUS = ['PENDING_ENTRY', 'ENTERED', 'TP', 'SL', 'TIME_EXIT', 'EXPIRED', 'CANCELLED'] as const;
export type SignalStatus = (typeof SIGNAL_STATUS)[number];
export const SIGNAL_OPEN: readonly SignalStatus[] = ['PENDING_ENTRY', 'ENTERED'];

export type SignalGradeLevel = 'STRONG' | 'NORMAL' | 'WEAK';

export interface SignalGrade {
  readonly level: SignalGradeLevel;
  readonly comment: string;
}

export interface Signal {
  readonly id: string;
  readonly time: string;
  readonly setupCode: string;
  readonly version: number;
  readonly instrumentId: string;
  readonly side: 'BUY' | 'SELL';
  readonly status: SignalStatus;
  readonly entry: number;
  readonly sl: number;
  readonly tp: number | null;
  readonly r: number | null;
  readonly closedAt: string | null;
  readonly grade?: SignalGrade | null;
}

export interface SignalSearchCriteria {
  setupCode?: string | null;
  instrumentId?: string | null;
  side?: 'BUY' | 'SELL' | null;
  /** Danh sách trạng thái cách nhau bởi dấu phẩy. */
  status?: string | null;
  page?: number;
  size?: number;
}

export interface LiveSummaryRow {
  readonly setupCode: string;
  readonly version: number;
  readonly liveWinRatePct: number | null;
  readonly oosWinRatePct: number | null;
  readonly liveAvgR: number | null;
  readonly oosAvgR: number | null;
  readonly signals: number;
  readonly totalR: number;
}

export const INSTRUMENT_SYNC = ['OK', 'BACKFILLING', 'STALE', 'ERROR'] as const;
export type InstrumentSync = (typeof INSTRUMENT_SYNC)[number];

export interface Instrument {
  readonly id: string;
  readonly symbol: string;
  readonly exchange: string;
  readonly active: boolean;
  readonly syncState: InstrumentSync;
  readonly monthsDone: number;
  readonly monthsTotal: number;
  /** Mili-giây của nến đóng gần nhất; null nếu chưa có. */
  readonly lastClosedCandleAt: number | null;
  readonly lagMinutes: number | null;
  readonly feePct: number;
  readonly slippagePct: number;
  readonly tags: readonly string[];
  readonly stale: boolean;
  readonly lastError: string | null;
  readonly gapsConfirmed: readonly string[];
}

export interface InstrumentStats {
  readonly active: number;
  readonly total: number;
  readonly backfilling: number;
  readonly stale: number;
  readonly errors: number;
}

export interface InstrumentSearchCriteria {
  q?: string | null;
  syncState?: InstrumentSync | null;
  active?: boolean | null;
  page?: number;
  size?: number;
}

export interface InstrumentFees {
  readonly feePct: number;
  readonly slippagePct: number;
  readonly tags: readonly string[];
}

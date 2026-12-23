export const INSTRUMENT_SYNC = ['OK', 'BACKFILLING', 'STALE', 'ERROR', 'PENDING'] as const;
export type InstrumentSync = (typeof INSTRUMENT_SYNC)[number];

/** Nguồn dữ liệu thị trường mà BE hỗ trợ khi thêm instrument. */
export const MARKET_SOURCES = ['BINANCE_UM', 'OANDA'] as const;
export type MarketSource = (typeof MARKET_SOURCES)[number];
export const DEFAULT_MARKET_SOURCE: MarketSource = 'BINANCE_UM';

/** Nguồn không có websocket nến realtime (BE chỉ đồng bộ định kỳ). */
const SOURCES_WITHOUT_LIVE: readonly MarketSource[] = ['OANDA'];

export const isMarketSource = (value: string | null): value is MarketSource => MARKET_SOURCES.some((s) => s === value);

/** `instrumentId` dạng `NGUỒN:MÃ`; id không có tiền tố nguồn được coi là Binance. */
export const supportsLiveStream = (instrumentId: string): boolean => !SOURCES_WITHOUT_LIVE.some((s) => instrumentId.startsWith(`${s}:`));

export interface Instrument {
  readonly id: string;
  readonly symbol: string;
  readonly exchange: string;
  readonly active: boolean;
  readonly syncState: InstrumentSync;
  readonly monthsDone: number;
  readonly monthsTotal: number;
  /** Số tháng dữ liệu đang có (từ lúc bắt đầu lịch sử tới nến mới nhất); null nếu chưa tải. */
  readonly historyMonths: number | null;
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

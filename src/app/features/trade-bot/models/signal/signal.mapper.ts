import type { LiveSummaryRow, Signal, SignalStatus } from './signal.model';
import { SIGNAL_STATUS } from './signal.model';

type Dto = Record<string, unknown>;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);

/** Mapper viết tay: trường thiếu là `null`, trạng thái lạ rơi về `EXPIRED`. */
export function toSignal(d: Dto): Signal {
  const plan = (d['plan'] ?? {}) as Dto;
  const status = SIGNAL_STATUS.includes(d['status'] as SignalStatus) ? (d['status'] as SignalStatus) : 'EXPIRED';
  return {
    id: str(d['id']),
    time: str(d['time']),
    setupCode: str(d['setupCode']),
    version: num(d['version']) ?? 0,
    instrumentId: str(d['instrumentId']),
    side: d['side'] === 'BUY' ? 'BUY' : 'SELL',
    status,
    entry: num(plan['entry']) ?? num(d['entry']) ?? 0,
    sl: num(plan['sl']) ?? num(d['sl']) ?? 0,
    tp: num(plan['tp']) ?? num(d['tp']),
    price: num(d['price']),
    r: num(d['r']),
    closedAt: typeof d['closedAt'] === 'string' ? d['closedAt'] : null,
  };
}

export function toLiveSummaryRow(d: Dto): LiveSummaryRow {
  return {
    setupCode: str(d['setupCode']),
    version: num(d['version']) ?? 0,
    liveWinRatePct: num(d['liveWinRatePct']),
    oosWinRatePct: num(d['oosWinRatePct']),
    liveAvgR: num(d['liveAvgR']),
    oosAvgR: num(d['oosAvgR']),
    signals: num(d['signals']) ?? 0,
    totalR: num(d['totalR']) ?? 0,
  };
}

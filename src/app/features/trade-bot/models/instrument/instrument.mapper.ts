import { dto, numOr0, strOrNull } from '../dto';
import type { Instrument, InstrumentSync } from './instrument.model';

/** Quá ngưỡng này (phút) kể từ lúc nến gần nhất đóng thì coin READY bị coi là STALE. */
export const INSTRUMENT_STALE_AFTER_MINUTES = 15;

/** BE đồng bộ nến M15 và chỉ cho giờ mở của nến đã đóng gần nhất. */
const CANDLE_MS = 15 * 60_000;

/** Số tháng tròn (UTC) từ `from` tới `to`. */
function monthsBetween(from: number, to: number): number {
  const a = new Date(from);
  const b = new Date(to);
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  return Math.max(0, months - (b.getUTCDate() < a.getUTCDate() ? 1 : 0));
}

const BPS_PER_PCT = 100;

function syncState(status: string | null, active: boolean, stale: boolean): InstrumentSync {
  if (status === 'ERROR' || status === 'DELISTED') return 'ERROR';
  if (status === 'NEW' && !active) return 'PENDING';
  if (status === 'NEW' || status === 'BACKFILLING') return 'BACKFILLING';
  return stale ? 'STALE' : 'OK';
}

/** Chuyển `InstrumentResponse` của BE sang model hiển thị của web. */
export function toInstrument(raw: unknown, now: number = Date.now()): Instrument {
  const d = dto(raw);
  const sync = dto(d['syncState']);
  const costs = dto(d['costs']);
  const backfill = dto(sync['backfill']);
  const status = strOrNull(sync['status']);
  const lastClosed = strOrNull(sync['lastClosedOpenTime']);
  const lastMs = lastClosed ? Date.parse(lastClosed) : NaN;
  const lagMinutes = Number.isFinite(lastMs) ? Math.max(0, Math.floor((now - lastMs - CANDLE_MS) / 60_000)) : null;
  const startMs = Date.parse(strOrNull(sync['historyStart']) ?? '');
  const stale = status === 'READY' && lagMinutes !== null && lagMinutes > INSTRUMENT_STALE_AFTER_MINUTES;
  return {
    id: String(d['id'] ?? ''),
    symbol: String(d['symbol'] ?? ''),
    exchange: String(d['source'] ?? ''),
    active: d['active'] === true,
    syncState: syncState(status, d['active'] === true, stale),
    monthsDone: numOr0(backfill['monthsDone']),
    monthsTotal: numOr0(backfill['monthsTotal']),
    historyMonths: Number.isFinite(lastMs) && Number.isFinite(startMs) ? monthsBetween(startMs, lastMs) : null,
    lastClosedCandleAt: Number.isFinite(lastMs) ? lastMs : null,
    lagMinutes,
    feePct: numOr0(costs['feeBps']) / BPS_PER_PCT,
    slippagePct: numOr0(costs['slippageBps']) / BPS_PER_PCT,
    tags: Array.isArray(d['tags']) ? d['tags'].map(String) : [],
    stale,
    lastError: strOrNull(sync['lastError']),
    gapsConfirmed: [],
  };
}

/** Phần trăm sang basis point mà BE dùng (làm tròn để tránh sai số số thực). */
export const pctToBps = (pct: number): number => Math.round(pct * BPS_PER_PCT);

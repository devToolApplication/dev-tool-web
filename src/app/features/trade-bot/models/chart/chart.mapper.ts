import type { TradeOverlays } from '../../api/trade-charts-api.service';
import { dto, dtoList, numOr0 } from '../dto';
import type { ChartIndicators, IndicatorPoint, RunChartOverlays, RunTradeMark, SignalMark, WalkWindow, ZoneBand } from './chart.model';

/** Chỉ báo web yêu cầu BE tính: RSI 14 và MA (SMA) 50. */
export const CHART_INDICATOR_SPECS = 'rsi:14,sma:50';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const ms = (v: unknown): number => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? 0 : t;
};
const side = (v: unknown): 'BUY' | 'SELL' => (v === 'SELL' ? 'SELL' : 'BUY');

/** Mili-giây của web → chuỗi ISO-8601 mà BE (`Instant`) yêu cầu. */
export const toIso = (epochMs: number): string => new Date(epochMs).toISOString();

export function toCandle(raw: unknown): { t: number; o: number; h: number; l: number; c: number; v: number } {
  const r = dto(raw);
  return { t: ms(r['openTime']), o: numOr0(r['open']), h: numOr0(r['high']), l: numOr0(r['low']), c: numOr0(r['close']), v: numOr0(r['volume']) };
}

const toPoints = (raw: unknown): IndicatorPoint[] =>
  dtoList(raw)
    .filter((p) => typeof p['value'] === 'number')
    .map((p) => ({ t: ms(p['barTime']), v: p['value'] as number }));

/** Danh sách `{spec, points}` của BE → `{rsi, ma}`: spec bắt đầu `rsi` là RSI, `sma|ema` đầu tiên là MA. */
export function toIndicators(raw: unknown): ChartIndicators {
  const items = dtoList(raw);
  const find = (re: RegExp) => items.find((i) => re.test(str(i['spec'])));
  return { rsi: toPoints(find(/^rsi/)?.['points']), ma: toPoints(find(/^(sma|ema)/)?.['points']) };
}

function toTradeMark(t: Record<string, unknown>): RunTradeMark {
  return { tradeNo: numOr0(t['tradeNo']), instrumentId: str(t['instrumentId']), entryTime: ms(t['entryTime']), side: side(t['side']), exitReason: str(t['exitReason']), r: numOr0(t['r']) };
}

/** BE chỉ trả cửa sổ test; không có đoạn train nên `trainFrom/trainTo` trùng `testFrom`. */
function toWindow(w: Record<string, unknown>): WalkWindow {
  const testFrom = ms(w['testFrom']);
  return { index: numOr0(w['index']), trainFrom: testFrom, trainTo: testFrom, testFrom, testTo: ms(w['testToExclusive']) };
}

export function toRunOverlays(raw: unknown): RunChartOverlays {
  const r = dto(raw);
  return { trades: dtoList(r['trades']).map(toTradeMark), windows: dtoList(r['windows']).map(toWindow) };
}

/** BE chưa trả vùng S/R cho màn Chart nên `zones` luôn rỗng. */
export function toSignalOverlay(raw: unknown): { signals: SignalMark[]; zones: ZoneBand[] } {
  const signals = dtoList(raw).map((s) => ({ id: str(s['id']), time: ms(s['barTime']), side: side(s['side']), setupCode: str(s['setupCode']) }));
  return { signals, zones: [] };
}

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** `TradeOverlayResponse` của BE (thời gian ISO) → `TradeOverlays` (mili-giây). */
export function toTradeOverlays(raw: unknown): TradeOverlays {
  const r = dto(raw);
  return {
    entryTime: ms(r['entryTime']),
    exitTime: ms(r['exitTime']),
    entryPrice: numOr0(r['entryPrice']),
    exitPrice: numOr0(r['exitPrice']),
    sl: numOr0(r['sl']),
    tp: numOrNull(r['tp']),
    zoneTop: numOrNull(r['zoneTop']),
    zoneBottom: numOrNull(r['zoneBottom']),
  };
}

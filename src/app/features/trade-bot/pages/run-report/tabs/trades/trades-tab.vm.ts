import type { ChartMarker, PriceBand, PriceBar, PriceLine } from '@shared/ui/patterns/price-chart/price-chart.models';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatR } from '@shared/utils/number-format';
import { priceText } from '../../../../utils/price-text';
import type { CandleDto, TradeOverlays } from '../../../../api/trade-charts-api.service';
import type { Trade, TradeSearchCriteria } from '../../../../models/run/run.model';

export interface TradeChartModel {
  readonly bars: readonly PriceBar[];
  readonly markers: readonly ChartMarker[];
  readonly lines: readonly PriceLine[];
  readonly bands: readonly PriceBand[];
}

/** Hợp đồng nến trả mili-giây; chart dùng giây (UTCTimestamp). */
const sec = (ms: number): number => Math.floor(ms / 1000);

export function toTradeChartModel(candles: readonly CandleDto[], o: TradeOverlays | null, side: 'BUY' | 'SELL'): TradeChartModel {
  const bars: PriceBar[] = candles.map((c) => ({ time: sec(c.t), open: c.o, high: c.h, low: c.l, close: c.c, volume: c.v }));
  if (!o) return { bars, markers: [], lines: [], bands: [] };
  const buy = side === 'BUY';
  const win = buy ? o.exitPrice > o.entryPrice : o.exitPrice < o.entryPrice;
  const markers: ChartMarker[] = [
    { id: 'entry', time: sec(o.entryTime), position: buy ? 'below' : 'above', shape: buy ? 'arrowUp' : 'arrowDown', tone: buy ? 'up' : 'down', text: 'Entry' },
    { id: 'exit', time: sec(o.exitTime), position: buy ? 'above' : 'below', shape: 'circle', tone: win ? 'ok' : 'bad', text: 'Exit' },
  ];
  const lines: PriceLine[] = [{ id: 'sl', price: o.sl, tone: 'down', dashed: true, label: 'SL' }];
  if (o.tp !== null) lines.push({ id: 'tp', price: o.tp, tone: 'up', dashed: true, label: 'TP' });
  const bands: PriceBand[] = [];
  if (o.zoneTop != null && o.zoneBottom != null) {
    bands.push({ id: 'zone', from: sec(o.entryTime), to: sec(o.exitTime), top: Math.max(o.zoneTop, o.zoneBottom), bottom: Math.min(o.zoneTop, o.zoneBottom), tone: 'zone' });
  }
  return { bars, markers, lines, bands };
}

export const tradeRowKey = (t: Pick<Trade, 'instrumentId' | 'tradeNo'>): string => `${t.instrumentId}:${t.tradeNo}`;

const fmtTime = (iso: string): string => iso.slice(0, 16).replace('T', ' ');
/** `NGUỒN:MÃ` → mã: tiền tố nguồn làm cột bị cắt mất phần phân biệt coin. */
const symbolOf = (id: string): string => id.slice(id.indexOf(':') + 1);

export function buildTradesTableConfig(): TableConfig<Trade> {
  return {
    rowKey: tradeRowKey,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.trades.empty',
    emptyDescription: 'tradeBot.trades.emptyHint',
    columns: [
      { key: 'tradeNo', header: 'tradeBot.trades.col.no', type: 'text', value: (t) => `#${t.tradeNo}`, mono: true, mobilePriority: 3, width: '0.9fr' },
      { key: 'instrumentId', header: 'tradeBot.runReport.col.coin', type: 'text', value: (t) => symbolOf(t.instrumentId), mono: true, mobilePriority: 1, width: '1.7fr' },
      { key: 'entryAt', header: 'tradeBot.trades.col.entry', type: 'text', value: (t) => fmtTime(t.entryAt), mono: true, hideBelow: 'md', width: '1.7fr' },
      { key: 'entryPrice', header: 'tradeBot.trades.col.entryPrice', type: 'number', value: (t) => priceText(t.entryPrice), align: 'end', mono: true, hideBelow: 'lg' },
      { key: 'exitPrice', header: 'tradeBot.trades.col.exitPrice', type: 'number', value: (t) => priceText(t.exitPrice), align: 'end', mono: true, hideBelow: 'lg' },
      { key: 'exitReason', header: 'tradeBot.runReport.col.reason', type: 'text', value: (t) => t.exitReason, mono: true, hideBelow: 'md', width: '0.7fr' },
      { key: 'barsHeld', header: 'tradeBot.trades.col.bars', type: 'number', value: (t) => t.barsHeld, align: 'end', mono: true, hideBelow: 'xl', width: '0.7fr' },
      { key: 'r', header: 'tradeBot.trades.col.r', type: 'number', value: (t) => formatR(t.r), align: 'end', mono: true, mobilePriority: 2, tone: (t) => (t.r < 0 ? 'danger' : t.r > 0 ? 'success' : null) },
    ],
  };
}

type Filters = Omit<TradeSearchCriteria, 'page' | 'size'>;

/** Đọc bộ lọc từ query URL của run (đúng các khoá `TradeListQuery` của BE: instrument, exitReason, window, year, minR, maxR). */
export function filtersFromQuery(get: (k: string) => string | null): Filters {
  const f: Filters = {};
  for (const k of ['instrument', 'exitReason', 'window'] as const) {
    const v = get(k);
    if (v) f[k] = v;
  }
  for (const k of ['year', 'minR', 'maxR'] as const) {
    const v = get(k);
    if (v !== null && v !== '' && Number.isFinite(Number(v))) f[k] = Number(v);
  }
  return f;
}

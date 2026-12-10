import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatR } from '@shared/utils/number-format';
import type { ChartMarker, PriceLine } from '@shared/ui/patterns/price-chart/price-chart.models';
import type { CandleDto } from '../../api/trade-charts-api.service';
import type { TradeChartModel } from '../run-report/tabs/trades/trades-tab.vm';
import type { LiveSummaryRow, Signal, SignalSearchCriteria } from '../../models/signal/signal.model';

export const SIGNALS_PAGE_SIZE = 20;

export function criteriaFromQuery(q: { get(k: string): string | null }): SignalSearchCriteria {
  const page = Number(q.get('page') ?? 0);
  const side = q.get('side');
  return {
    setupCode: q.get('setupCode') || null,
    instrumentId: q.get('instrumentId') || null,
    side: side === 'BUY' || side === 'SELL' ? side : null,
    status: q.get('status') || null,
    page: Number.isInteger(page) && page > 0 ? page : 0,
    size: SIGNALS_PAGE_SIZE,
  };
}

/** Tín hiệu mới có khớp bộ lọc đang xem không (để quyết định chèn vào bảng hay chỉ đếm). */
export function matchesCriteria(s: Signal, c: SignalSearchCriteria): boolean {
  if (c.setupCode && s.setupCode !== c.setupCode) return false;
  if (c.instrumentId && s.instrumentId !== c.instrumentId) return false;
  if (c.side && s.side !== c.side) return false;
  if (c.status && !c.status.split(',').includes(s.status)) return false;
  return true;
}

const fmtPx = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 4 });

/** "vào · SL · TP" trong một ô mono. */
export const planText = (s: Pick<Signal, 'entry' | 'sl' | 'tp'>): string => `${fmtPx(s.entry)} · ${fmtPx(s.sl)} · ${s.tp === null ? '—' : fmtPx(s.tp)}`;

export interface PriceBarVm {
  readonly sl: number;
  readonly entry: number;
  readonly tp: number | null;
  readonly price: number | null;
}

/** Vị trí 0–100% của SL, vào, TP và giá hiện tại trên thanh giá (kẹp trong thanh). */
export function priceBar(s: Pick<Signal, 'entry' | 'sl' | 'tp' | 'price'>): PriceBarVm {
  const pts = [s.sl, s.entry, ...(s.tp === null ? [] : [s.tp]), ...(s.price === null ? [] : [s.price])];
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const pos = (v: number): number => (hi === lo ? 50 : Math.round(((v - lo) / (hi - lo)) * 1000) / 10);
  return { sl: pos(s.sl), entry: pos(s.entry), tp: s.tp === null ? null : pos(s.tp), price: s.price === null ? null : pos(s.price) };
}

export type DeltaTone = 'danger' | 'ok' | 'neutral';

/** Chênh xấu giữa thực tế và ngoài mẫu: tỷ lệ thắng thấp hơn quá 5 điểm hoặc R trung bình thấp hơn quá 0,1. */
export function liveTone(r: LiveSummaryRow): DeltaTone {
  const winGap = r.liveWinRatePct !== null && r.oosWinRatePct !== null ? r.liveWinRatePct - r.oosWinRatePct : 0;
  const rGap = r.liveAvgR !== null && r.oosAvgR !== null ? r.liveAvgR - r.oosAvgR : 0;
  if (winGap < -5 || rGap < -0.1) return 'danger';
  if (winGap > 0 && rGap >= 0) return 'ok';
  return 'neutral';
}

const fmtTime = (iso: string): string => iso.slice(5, 16).replace('T', ' ');

export function buildSignalsTableConfig(t: (key: string) => string = (k) => k): TableConfig<Signal> {
  return {
    rowKey: (s) => s.id,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.signals.empty',
    emptyDescription: 'tradeBot.signals.emptyHint',
    columns: [
      { key: 'time', header: 'tradeBot.signals.col.time', type: 'text', value: (s) => fmtTime(s.time), mono: true, mobilePriority: 2 },
      { key: 'setup', header: 'tradeBot.signals.col.setup', type: 'text', value: (s) => `${s.setupCode}@v${s.version}`, mono: true, mobilePriority: 1, hideBelow: 'md' },
      { key: 'instrumentId', header: 'tradeBot.runReport.col.coin', type: 'text', value: (s) => s.instrumentId, mono: true, mobilePriority: 1 },
      { key: 'side', header: 'tradeBot.signals.col.side', type: 'text', value: (s) => s.side, mono: true, hideBelow: 'md' },
      { key: 'plan', header: 'tradeBot.signals.col.plan', type: 'text', width: '1.6fr', value: (s) => planText(s), mono: true, hideBelow: 'lg' },
      { key: 'status', header: 'tradeBot.signals.col.status', type: 'text', value: (s) => t(`tradeBot.signals.status.${s.status}`), mobilePriority: 3 },
      { key: 'r', header: 'tradeBot.trades.col.r', type: 'number', value: (s) => (s.r === null ? '—' : formatR(s.r)), align: 'end', mono: true, mobilePriority: 3, tone: (s) => (s.r === null ? null : s.r < 0 ? 'danger' : s.r > 0 ? 'success' : null) },
    ],
  };
}

/** Chart nến quanh tín hiệu: mũi tên vào lệnh, đường SL/TP, nến tính theo giây. */
export function toSignalChartModel(candles: readonly CandleDto[], s: Signal): TradeChartModel {
  const sec = (ms: number): number => Math.floor(ms / 1000);
  const buy = s.side === 'BUY';
  const bars = candles.map((c) => ({ time: sec(c.t), open: c.o, high: c.h, low: c.l, close: c.c, volume: c.v }));
  const lines: PriceLine[] = [
    { id: 'entry', price: s.entry, tone: 'muted', label: 'Entry' },
    { id: 'sl', price: s.sl, tone: 'down', dashed: true, label: 'SL' },
  ];
  if (s.tp !== null) lines.push({ id: 'tp', price: s.tp, tone: 'up', dashed: true, label: 'TP' });
  const markers: ChartMarker[] = [{ id: 'signal', time: sec(Date.parse(s.time)), position: buy ? 'below' : 'above', shape: buy ? 'arrowUp' : 'arrowDown', tone: buy ? 'up' : 'down', text: s.side }];
  return { bars, markers, lines, bands: [] };
}

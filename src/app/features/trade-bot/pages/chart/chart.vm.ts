import type { ChartMarker, PriceBand, VerticalMarker } from '@shared/ui/patterns/price-chart/price-chart.models';
import type { RunTradeMark, SignalMark, TradeOutcome, WalkWindow, ZoneBand } from '../../models/chart/chart.model';

const sec = (ms: number): number => Math.floor(ms / 1000);

export const isWin = (t: Pick<RunTradeMark, 'r'>): boolean => t.r > 0;

export function filterTrades(trades: readonly RunTradeMark[], outcome: TradeOutcome): RunTradeMark[] {
  return trades.filter((t) => (outcome === 'win' ? isWin(t) : outcome === 'loss' ? !isWin(t) : true));
}

export const outcomeCounts = (trades: readonly RunTradeMark[]): { all: number; win: number; loss: number } => ({
  all: trades.length,
  win: trades.filter(isWin).length,
  loss: trades.filter((t) => !isWin(t)).length,
});

export const markerId = (t: Pick<RunTradeMark, 'instrumentId' | 'tradeNo'>): string => `trade:${t.instrumentId}:${t.tradeNo}`;

export function parseMarkerId(id: string): { instrumentId: string; tradeNo: number } | null {
  const m = /^trade:([^:]+):(\d+)$/.exec(id);
  return m ? { instrumentId: m[1], tradeNo: Number(m[2]) } : null;
}

/** Mũi tên vào lệnh; màu theo thắng/thua, ký hiệu ✓ TP, ✕ SL, ⏱ hết giờ. */
export function toChartMarkers(trades: readonly RunTradeMark[], outcome: TradeOutcome): ChartMarker[] {
  return filterTrades(trades, outcome).map((t) => {
    const buy = t.side === 'BUY';
    const mark = t.exitReason === 'TP' ? '✓' : t.exitReason === 'SL' ? '✕' : '⏱';
    return {
      id: markerId(t),
      time: sec(t.entryTime),
      position: buy ? 'below' : 'above',
      shape: buy ? 'arrowUp' : 'arrowDown',
      tone: isWin(t) ? 'ok' : 'bad',
      text: `${mark} #${t.tradeNo}`,
    } satisfies ChartMarker;
  });
}

export function toSignalMarkers(signals: readonly SignalMark[]): ChartMarker[] {
  return signals.map((s) => ({ id: `signal:${s.id}`, time: sec(s.time), position: s.side === 'BUY' ? 'below' : 'above', shape: 'circle', tone: 'ai', text: s.setupCode }) satisfies ChartMarker);
}

/** Vạch dọc đầu mỗi đoạn huấn luyện/kiểm tra: "Huấn luyện · CS4" và "Kiểm tra · CS4". */
export function toWindowVerticals(windows: readonly WalkWindow[], labels: { train: string; test: string }): VerticalMarker[] {
  return windows.flatMap((w) => [
    { id: `w${w.index}-train`, time: sec(w.trainFrom), label: `${labels.train} · CS${w.index}`, tone: 'muted' } satisfies VerticalMarker,
    { id: `w${w.index}-test`, time: sec(w.testFrom), label: `${labels.test} · CS${w.index}`, tone: 'active' } satisfies VerticalMarker,
  ]);
}

export function toZoneBands(zones: readonly ZoneBand[]): PriceBand[] {
  return zones.map((z) => ({ id: z.id, from: sec(z.from), to: sec(z.to), top: Math.max(z.top, z.bottom), bottom: Math.min(z.top, z.bottom), tone: 'zone' }) satisfies PriceBand);
}

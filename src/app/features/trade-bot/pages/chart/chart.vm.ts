import type { ChartMarker, PriceBand, VerticalMarker } from '@shared/ui/patterns/price-chart/price-chart.models';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { CHART_TFS } from '../../models/chart/chart.model';
import type { ChartTf, LayerId, PaneId, RunTradeMark, SignalMark, TradeOutcome, WalkWindow, ZoneBand } from '../../models/chart/chart.model';
import type { Run } from '../../models/run/run.model';
import { toInstrumentId } from '../../models/rule/preview.mapper';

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
  const marks = windows.flatMap((w) => [
    { id: `w${w.index}-train`, time: sec(w.trainFrom), label: `${labels.train} · CS${w.index}`, tone: 'muted' } satisfies VerticalMarker,
    { id: `w${w.index}-test`, time: sec(w.testFrom), label: `${labels.test} · CS${w.index}`, tone: 'active' } satisfies VerticalMarker,
  ]);
  // Walk-forward trượt theo đoạn kiểm tra nên ranh giới của hai cửa sổ hay trùng nhau: gộp lại để chữ không in đè.
  const byTime = new Map<number, VerticalMarker>();
  for (const m of marks) {
    const prev = byTime.get(m.time);
    byTime.set(m.time, prev ? { ...prev, label: `${prev.label} / ${m.label}`, tone: prev.tone === 'active' ? prev.tone : m.tone } : m);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export function toZoneBands(zones: readonly ZoneBand[]): PriceBand[] {
  return zones.map((z) => ({ id: z.id, from: sec(z.from), to: sec(z.to), top: Math.max(z.top, z.bottom), bottom: Math.min(z.top, z.bottom), tone: 'zone' }) satisfies PriceBand);
}

export const DEFAULT_LAYERS: readonly LayerId[] = ['trades', 'windows', 'live'];
export const ALL_LAYERS: readonly LayerId[] = ['trades', 'signals', 'zones', 'ma', 'windows', 'live'];
const ALL_PANES: readonly PaneId[] = ['rsi', 'volume'];
const DEFAULT_INSTRUMENT = 'BTCUSDT';
const DEFAULT_TF: ChartTf = 'H1';

export interface ChartUrlState {
  readonly instrumentId: string;
  readonly tf: ChartTf;
  readonly runId: string | null;
  readonly outcome: TradeOutcome;
  readonly layers: ReadonlySet<LayerId>;
  readonly panes: ReadonlySet<PaneId>;
}

const pick = <T extends string>(allowed: readonly T[], raw: string): T[] => raw.split(',').filter((v): v is T => (allowed as readonly string[]).includes(v));

/** Đọc query param của màn Chart; giá trị lạ rơi về mặc định, thiếu `layers` thì dùng bộ lớp mặc định. */
export function parseChartUrlState(q: { get(key: string): string | null }): ChartUrlState {
  const tf = CHART_TFS.find((t) => t === q.get('tf')) ?? DEFAULT_TF;
  const layerParam = q.get('layers');
  return {
    instrumentId: toInstrumentId(q.get('instrumentId') ?? DEFAULT_INSTRUMENT),
    tf,
    runId: q.get('runId'),
    outcome: (['win', 'loss'] as const).find((o) => o === q.get('outcome')) ?? 'all',
    layers: new Set(layerParam === null ? DEFAULT_LAYERS : pick(ALL_LAYERS, layerParam)),
    panes: new Set(pick(ALL_PANES, q.get('panes') ?? '')),
  };
}

/** Giá trị query cho tập lớp/pane: rỗng → null (bỏ param); đúng bộ mặc định → null. */
export function toQueryList(set: ReadonlySet<string>): string | null {
  return set.size ? [...set].sort().join(',') : null;
}

export function toLayersQuery(layers: ReadonlySet<LayerId>): string | null {
  const isDefault = layers.size === DEFAULT_LAYERS.length && DEFAULT_LAYERS.every((l) => layers.has(l));
  return isDefault ? null : (toQueryList(layers) ?? '');
}

export function toCoinOptions(symbols: readonly string[]): SelectOption[] {
  // BE chỉ nhận id đầy đủ `<nguồn>:<ký hiệu>`; nhãn vẫn hiển thị ký hiệu ngắn.
  return symbols.map((symbol) => ({ label: symbol, value: toInstrumentId(symbol) }));
}

export function toRunOptions(runs: readonly Pick<Run, 'setupCode' | 'version' | 'runId'>[]): SelectOption[] {
  return runs.map((r) => ({ label: `${r.setupCode} v${r.version} · ${r.runId}`, value: r.runId }));
}

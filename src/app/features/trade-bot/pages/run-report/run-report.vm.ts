import type { LineSeriesInput } from '@shared/ui/patterns/line-chart/line-chart.models';
import type { MetricVm } from '../../models/run/metric.vm';
import type { CurvePoint, Run } from '../../models/run/run.model';

export const RUN_TABS = ['review', 'metrics', 'instruments', 'trades', 'loss'] as const;
export type RunTab = (typeof RUN_TABS)[number];

export const STABILITY_WARN = 0.6;

export function parseRunTab(v: string | null): RunTab {
  return (RUN_TABS as readonly string[]).includes(v ?? '') ? (v as RunTab) : 'review';
}

/** 6 thẻ chỉ số; ổn định tham số < 0.6 thì tone warning. */
export function toRunMetricStrip(run: Run): MetricVm[] {
  const s = run.summary;
  const warn = s?.paramStability !== null && s?.paramStability !== undefined && s.paramStability < STABILITY_WARN;
  const m = (key: string, value: number | null | undefined, format: MetricVm['format'], extra: Partial<MetricVm> = {}): MetricVm => ({
    key,
    labelKey: `tradeBot.check.${key}`,
    value: value ?? null,
    format,
    tone: 'default',
    ...extra,
  });
  return [
    m('cagrPct', s?.cagrPct, 'percent'),
    m('maxDrawdownPct', s?.maxDrawdownPct, 'percent'),
    m('profitableInstrumentsPct', s?.profitableInstrumentsPct, 'percent'),
    m('totalTrades', s?.totalTrades, 'number'),
    m('expectancyR', s?.expectancyR, 'r'),
    m('paramStability', s?.paramStability, 'number', warn ? { tone: 'warning', hintKey: 'tradeBot.runReport.stabilityHint' } : {}),
  ];
}

/** Lý do không cho duyệt, hoặc null khi được phép (WALK_FORWARD + DONE + ĐẠT). */
export function approveBlockedReason(run: Run): string | null {
  if (run.mode !== 'WALK_FORWARD') return 'tradeBot.runReport.approveBlocked.mode';
  if (run.status !== 'DONE') return 'tradeBot.runReport.approveBlocked.status';
  if (run.pass !== true) return 'tradeBot.runReport.approveBlocked.fail';
  return null;
}

function toSeconds(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}

/** Điểm thời gian phải tăng nghiêm ngặt, nếu không biểu đồ lỗi. */
function points(curve: readonly CurvePoint[], pick: (p: CurvePoint) => number): { time: number; value: number }[] {
  const out: { time: number; value: number }[] = [];
  for (const p of curve) {
    const time = toSeconds(p.t);
    if (Number.isNaN(time) || (out.length && time <= out[out.length - 1].time)) continue;
    out.push({ time, value: pick(p) });
  }
  return out;
}

export function toEquitySeries(curve: readonly CurvePoint[], label: string): LineSeriesInput[] {
  return [{ id: 'equity', label, tone: 'primary', points: points(curve, (p) => p.equity) }];
}

export function toDrawdownSeries(curve: readonly CurvePoint[], label: string): LineSeriesInput[] {
  return [{ id: 'drawdown', label, tone: 'bad', points: points(curve, (p) => -Math.abs(p.drawdownPct)) }];
}

import type { StatItem } from '@shared/ui/data-display/stat-strip/stat-strip.component';
import { formatNumber, formatPercent, formatR } from '@shared/utils/number-format';
import { checkPasses } from '../../models/run/check';
import type { LineSeriesInput } from '@shared/ui/patterns/line-chart/line-chart.models';
import type { MetricVm } from '../../models/run/metric.vm';
import type { CurvePoint, Run } from '../../models/run/run.model';
import type { ProgressState } from '@shared/ui/feedback/realtime-progress-bar/realtime-progress-bar.component';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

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

export function toRunStats(run: Run): StatItem[] {
  const failing = new Set(run.checks.filter((c) => !checkPasses(c)).map((c) => c.key));
  return toRunMetricStrip(run).map((m) => ({
    label: m.labelKey,
    value: m.value === null ? null : m.format === 'percent' ? formatPercent(m.value) : m.format === 'r' ? formatR(m.value) : formatNumber(m.value, Number.isInteger(m.value) ? 0 : 2),
    tone: failing.has(m.key) ? 'danger' : m.tone === 'warning' ? 'warning' : 'default',
  }));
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

/** `?window=3` → `W3`; giá trị đã có tiền tố giữ nguyên. */
export function toHighlightWindow(param: string | null): string | null {
  if (!param) return null;
  return /^\d+$/.test(param) ? `W${param}` : param;
}

export interface RunTabItem {
  readonly value: RunTab;
  readonly label: string;
  readonly disabled: boolean;
}

/** Run đang chạy hoặc thất bại: chỉ tab review dùng được. */
export function toRunTabItems(run: Run | null, isActive: boolean): RunTabItem[] {
  const locked = isActive || run?.status === 'FAILED';
  return RUN_TABS.map((value) => ({ value, label: `tradeBot.runReport.tab.${value}`, disabled: locked && value !== 'review' }));
}

export function toRunProgress(run: Run | null, isActive: boolean): ProgressState | null {
  if (!run || !isActive) return null;
  return { id: run.runId, status: run.status === 'QUEUED' ? 'queued' : 'running', percent: run.progressPct ?? 0, title: run.runId };
}

export interface RunBreadcrumbItem {
  readonly label: string;
  readonly routerLink?: string;
}

export function toRunBreadcrumb(run: Run | null, runId: string): RunBreadcrumbItem[] {
  const items: RunBreadcrumbItem[] = [{ label: 'tradeBot.nav.setups', routerLink: TRADE_BOT_ROUTES.setups }];
  if (run) items.push({ label: run.setupCode, routerLink: TRADE_BOT_ROUTES.setup(run.setupCode) });
  items.push({ label: runId });
  return items;
}

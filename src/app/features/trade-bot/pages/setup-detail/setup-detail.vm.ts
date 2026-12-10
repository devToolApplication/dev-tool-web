import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatPercent, formatSigned } from '@shared/utils/number-format';
import type { Run } from '../../models/run/run.model';
import type { LiveVsBacktest, SetupVersion } from '../../models/setup/setup.model';
import type { SetupStatus } from '../../models/status';

export const SETUP_TABS = ['overview', 'runs', 'config', 'signals', 'notes'] as const;
export type SetupTab = (typeof SETUP_TABS)[number];

export function parseSetupTab(v: string | null): SetupTab {
  return SETUP_TABS.find((t) => t === v) ?? 'overview';
}

export interface TimelineNodeVm {
  readonly version: number;
  readonly status: SetupStatus;
  readonly changeSummary: string | null;
  readonly createdAt: string | null;
  readonly cagrPct: number | null;
  /** Phiên bản đang duyệt: `aria-current="true"`. */
  readonly current: boolean;
  /** Mốc cuối không có đường nối. */
  readonly last: boolean;
}

export function toVersionTimelineVm(versions: readonly SetupVersion[], approved: number | null): TimelineNodeVm[] {
  const sorted = [...versions].sort((a, b) => a.version - b.version);
  return sorted.map((v, i) => ({
    version: v.version,
    status: v.status,
    changeSummary: v.changeSummary,
    createdAt: v.createdAt,
    cagrPct: v.bestRun?.cagrPct ?? null,
    current: v.version === approved,
    last: i === sorted.length - 1,
  }));
}

export const APPROVE_MAX_AGE_DAYS = 30;

/** Chỉ run WALK_FORWARD, DONE, ĐẠT, đúng phiên bản, không cũ quá 30 ngày mới duyệt được. */
export function eligibleApproveRuns(runs: readonly Run[], version: number, now = Date.now()): Run[] {
  const maxAge = APPROVE_MAX_AGE_DAYS * 86_400_000;
  return runs.filter((r) => {
    if (r.mode !== 'WALK_FORWARD' || r.status !== 'DONE' || r.pass !== true || r.version !== version) return false;
    const done = r.finishedAt ? Date.parse(r.finishedAt) : NaN;
    return Number.isFinite(done) && now - done <= maxAge;
  });
}

export interface Violation {
  readonly rule: string;
  readonly message: string;
}

export interface ApprovedRunMetricsVm {
  readonly cagr: string | null;
  readonly maxDrawdown: string | null;
  readonly profitableInstruments: string | null;
  readonly totalTrades: number | null;
}

/** Bốn thẻ chỉ số của run đang duyệt; thiếu số liệu thì giữ `null` để hiện "—". */
export function toApprovedRunMetrics(run: Run): ApprovedRunMetricsVm {
  const s = run.summary;
  const pct = (v: number | null | undefined, digits?: number): string | null => (v === null || v === undefined ? null : formatPercent(v, digits));
  return {
    cagr: pct(s?.cagrPct),
    maxDrawdown: pct(s?.maxDrawdownPct),
    profitableInstruments: pct(s?.profitableInstrumentsPct, 0),
    totalTrades: s?.totalTrades ?? null,
  };
}

export interface LiveVsRowVm {
  readonly metric: string;
  readonly live: number | null;
  readonly outOfSample: number | null;
  /** live − out-of-sample; `null` khi thiếu một trong hai. */
  readonly diff: number | null;
}

export function toLiveVsRows(lv: LiveVsBacktest): LiveVsRowVm[] {
  return lv.rows.map((r) => ({
    metric: r.metric,
    live: r.live,
    outOfSample: r.outOfSample,
    diff: r.live !== null && r.outOfSample !== null ? r.live - r.outOfSample : null,
  }));
}

export const LIVE_VS_MIN_SIGNALS = 30;

export function buildLiveVsTableConfig(translate: (key: string) => string): TableConfig<LiveVsRowVm> {
  const num = (v: number | null): string | null => (v === null ? null : String(v));
  return {
    rowKey: (r) => r.metric,
    columns: [
      { key: 'metric', header: 'tradeBot.setupDetail.lv.metric', type: 'text', value: (r) => translate(`tradeBot.metric.${r.metric}`), mobilePriority: 1 },
      { key: 'live', header: 'tradeBot.setupDetail.lv.live', type: 'number', align: 'end', mono: true, value: (r) => num(r.live), mobilePriority: 2 },
      { key: 'oos', header: 'tradeBot.setupDetail.lv.oos', type: 'number', align: 'end', mono: true, value: (r) => num(r.outOfSample), mobilePriority: 3 },
      { key: 'diff', header: 'tradeBot.setupDetail.lv.diff', type: 'number', align: 'end', mono: true, value: (r) => (r.diff === null ? null : formatSigned(r.diff, 2)) },
    ],
  };
}

export function buildRunsTableConfig(translate: (key: string) => string): TableConfig<Run> {
  const pct = (v: number | null | undefined): string | null => (v === null || v === undefined ? null : formatPercent(v));
  return {
    rowKey: (r) => r.runId,
    selection: { max: 2 },
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.setupDetail.runs.empty',
    columns: [
      { key: 'runId', header: 'tradeBot.setupDetail.runs.run', type: 'custom', customTemplateKey: 'run', mobilePriority: 1 },
      { key: 'version', header: 'tradeBot.setups.col.version', type: 'text', mono: true, value: (r) => `v${r.version}`, hideBelow: 'md' },
      { key: 'mode', header: 'tradeBot.setupDetail.runs.mode', type: 'text', value: (r) => translate(`tradeBot.runMode.${r.mode}`), hideBelow: 'md' },
      { key: 'verdict', header: 'tradeBot.setupDetail.runs.verdict', type: 'custom', customTemplateKey: 'verdict', mobilePriority: 2 },
      { key: 'cagr', header: 'tradeBot.setups.col.cagr', type: 'number', align: 'end', value: (r) => pct(r.summary?.cagrPct), mobilePriority: 3 },
      { key: 'dd', header: 'tradeBot.setups.col.drawdown', type: 'number', align: 'end', value: (r) => pct(r.summary?.maxDrawdownPct), hideBelow: 'lg' },
    ],
  };
}

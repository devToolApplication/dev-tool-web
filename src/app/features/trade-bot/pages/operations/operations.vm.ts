import type { LineSeriesInput } from '@shared/ui/patterns/line-chart/line-chart.models';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { OpsIssue, OpsOverview, OpsQueueItem, OpsWsState } from '../../models/ops/ops.model';
import { RUN_STATUS_META } from '../../models/status';

export type QueueFilter = 'all' | 'ai' | 'mine';
export type ChipVariantName = 'default' | 'success' | 'danger' | 'warning' | 'link' | 'muted';

export function wsVariant(state: OpsWsState): ChipVariantName {
  return state === 'OK' ? 'success' : state === 'SLOW' ? 'warning' : 'danger';
}

/** Băng tổng: số lỗi và cảnh báo trong `issues`. */
export function issueCounts(issues: readonly OpsIssue[]): { errors: number; warnings: number; total: number } {
  const errors = issues.filter((i) => i.severity === 'error').length;
  return { errors, warnings: issues.length - errors, total: issues.length };
}

export function weightPct(used: number, limit: number): number {
  return limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
}

export function weightTone(pct: number): 'success' | 'warning' | 'danger' {
  return pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : 'success';
}

/** "~1 phút 35 giây" từ số giây dự kiến; null → "—". */
export function etaText(sec: number | null, t: (k: string) => string): string {
  if (sec == null) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m} ${t('tradeBot.operations.minShort')} ${s} ${t('tradeBot.operations.secShort')}` : `${s} ${t('tradeBot.operations.secShort')}`;
}

export function filterQueue(queue: readonly OpsQueueItem[], f: QueueFilter): readonly OpsQueueItem[] {
  return f === 'ai' ? queue.filter((q) => q.byAi) : f === 'mine' ? queue.filter((q) => !q.byAi) : queue;
}

export function queueCounts(queue: readonly OpsQueueItem[]): Record<QueueFilter, number> {
  return { all: queue.length, ai: queue.filter((q) => q.byAi).length, mine: queue.filter((q) => !q.byAi).length };
}

export function canCancel(q: OpsQueueItem): boolean {
  return q.status === 'QUEUED' || q.status === 'RUNNING';
}

export function toLineSeries(id: string, label: string, tone: LineSeriesInput['tone'], points: OpsOverview['wsLatencySeries']): LineSeriesInput[] {
  return points.length ? [{ id, label, tone, points: [...points] }] : [];
}

/** "18:40:12" theo giờ UTC (cùng quy ước các màn khác). */
export function clockText(ms: number | null): string {
  if (ms == null) return '—';
  return new Date(ms).toISOString().slice(11, 19);
}

export function buildQueueTableConfig(t: (k: string) => string = (k) => k): TableConfig<OpsQueueItem> {
  return {
    rowKey: (q) => q.runId,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.operations.queue.empty',
    columns: [
      { key: 'pos', header: 'tradeBot.operations.queue.col.pos', type: 'text', value: (q) => String(q.position), mono: true, width: '50px', mobilePriority: 3 },
      { key: 'run', header: 'tradeBot.operations.queue.col.run', type: 'text', value: (q) => q.runId, mono: true, mobilePriority: 1, width: '110px' },
      { key: 'setup', header: 'tradeBot.operations.queue.col.setup', type: 'text', value: (q) => q.setupCode, mobilePriority: 1 },
      { key: 'status', header: 'tradeBot.operations.queue.col.status', type: 'text', value: (q) => t(RUN_STATUS_META[q.status].labelKey), mobilePriority: 2, width: '110px' },
      { key: 'by', header: 'tradeBot.operations.queue.col.by', type: 'text', value: (q) => (q.byAi ? `${q.createdBy} · AI` : q.createdBy), hideBelow: 'md', width: '140px' },
      { key: 'eta', header: 'tradeBot.operations.queue.col.eta', type: 'text', value: (q) => etaText(q.etaSec, t), mono: true, hideBelow: 'md', width: '120px' },
      { key: 'actions', header: 'tradeBot.operations.queue.col.actions', type: 'custom', customTemplateKey: 'actions', mobilePriority: 3, width: '90px' },
    ],
  };
}

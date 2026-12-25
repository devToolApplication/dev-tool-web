import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { Experiment } from '../../models/experiment/experiment.model';
import { EXPERIMENT_BUDGET_MAX, EXPERIMENT_BUDGET_MIN } from '../../models/experiment/experiment.model';
import { formatDateTime } from '@shared/utils/date-time';

export const EXPERIMENTS_PAGE_SIZE = 10;

/** Phần trăm ngân sách đã dùng, kẹp 0–100 (ngân sách 0 → 0). */
export function budgetPct(b: Pick<Experiment['budget'], 'used' | 'maxRuns'>): number {
  return b.maxRuns > 0 ? Math.min(100, Math.max(0, Math.round((b.used / b.maxRuns) * 100))) : 0;
}

/** Kiểm tra ngân sách nhập ở dialog: số nguyên 1–200. Trả key i18n lỗi hoặc `null`. */
export function validateBudget(v: number | null): string | null {
  if (v === null || !Number.isInteger(v)) return 'tradeBot.exploreIdea.budgetInvalid';
  return v < EXPERIMENT_BUDGET_MIN || v > EXPERIMENT_BUDGET_MAX ? 'tradeBot.exploreIdea.budgetRange' : null;
}

export function buildExperimentsTableConfig(t: (key: string) => string = (k) => k): TableConfig<Experiment> {
  return {
    rowKey: (e) => e.id,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.experiments.empty',
    emptyDescription: 'tradeBot.experiments.emptyHint',
    columns: [
      { key: 'title', header: 'tradeBot.experiments.col.title', type: 'text', value: (e) => e.title, mobilePriority: 1, width: '2fr' },
      { key: 'status', header: 'tradeBot.experiments.col.status', type: 'custom', customTemplateKey: 'status', value: (e) => t(`tradeBot.experiments.status.${e.status}`), mobilePriority: 2 },
      { key: 'budget', header: 'tradeBot.experiments.col.budget', type: 'custom', customTemplateKey: 'budget', mobilePriority: 2 },
      { key: 'pass', header: 'tradeBot.experiments.col.pass', type: 'text', value: (e) => (e.runsSummary ? `${e.runsSummary.pass} / ${e.runsSummary.total}` : '—'), align: 'end', mono: true, mobilePriority: 3, cardAside: true },
      { key: 'createdAt', header: 'tradeBot.experiments.col.createdAt', type: 'text', value: (e) => formatDateTime(e.createdAt), align: 'end', mono: true, hideBelow: 'md' },
    ],
  };
}

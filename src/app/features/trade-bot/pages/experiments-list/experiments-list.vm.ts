import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { Experiment } from '../../models/experiment/experiment.model';
import { EXPERIMENT_BUDGET_MAX, EXPERIMENT_BUDGET_MIN } from '../../models/experiment/experiment.model';

export const EXPERIMENTS_PAGE_SIZE = 10;

export function truncate(text: string, max = 80): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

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
      { key: 'title', header: 'tradeBot.experiments.col.title', type: 'text', value: (e) => e.title, mobilePriority: 1, width: '1.2fr' },
      { key: 'intent', header: 'tradeBot.experiments.col.intent', type: 'text', value: (e) => truncate(e.intent), hideBelow: 'lg', width: '1.6fr' },
      { key: 'status', header: 'tradeBot.experiments.col.status', type: 'text', value: (e) => t(`tradeBot.experiments.status.${e.status}`), mobilePriority: 2 },
      { key: 'budget', header: 'tradeBot.experiments.col.budget', type: 'custom', customTemplateKey: 'budget', mobilePriority: 2 },
      { key: 'pass', header: 'tradeBot.experiments.col.pass', type: 'text', value: (e) => `${e.runsSummary.pass} / ${e.runsSummary.total}`, align: 'end', mono: true, mobilePriority: 3 },
      { key: 'createdAt', header: 'tradeBot.experiments.col.createdAt', type: 'text', value: (e) => e.createdAt.slice(0, 16).replace('T', ' '), mono: true, hideBelow: 'md' },
    ],
  };
}

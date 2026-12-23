import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import { formatPercent } from '@shared/utils/number-format';
import type { SetupCounts, SetupRow, SetupSearchCriteria } from '../../models/setup/setup.model';

export type QuickFilterId = 'all' | 'approved' | 'fail' | 'draft' | 'ai';

const QUICK: Record<QuickFilterId, { readonly status: string | null; readonly verdict: string | null; readonly awaitingAi: string | null }> = {
  all: { status: null, verdict: null, awaitingAi: null },
  approved: { status: 'APPROVED', verdict: null, awaitingAi: null },
  fail: { status: null, verdict: 'FAIL', awaitingAi: null },
  draft: { status: 'DRAFT', verdict: null, awaitingAi: null },
  ai: { status: null, verdict: null, awaitingAi: 'true' },
};

export const quickFilterParams = (id: string): Record<string, string | null> => ({ ...(QUICK[id as QuickFilterId] ?? QUICK.all), page: null });

export function quickFilterId(c: Partial<SetupSearchCriteria>): QuickFilterId | null {
  const hit = (Object.keys(QUICK) as QuickFilterId[]).find((id) => {
    const q = QUICK[id];
    return q.status === (c.status ?? null) && q.verdict === (c.verdict ?? null) && !!q.awaitingAi === !!c.awaitingAi;
  });
  return hit ?? null;
}

export function toQuickFilters(counts: SetupCounts | null): QuickFilter[] {
  return (Object.keys(QUICK) as QuickFilterId[]).map((id) => ({
    id,
    label: `tradeBot.setups.quick.${id}`,
    count: id === 'all' ? (counts?.total ?? null) : id === 'approved' ? (counts?.approved ?? null) : null,
  }));
}

/** Ngưỡng thụt vốn của check `maxDrawdownPct` (mockup: 20%). */
export const MAX_DRAWDOWN_THRESHOLD = 20;

export function buildSetupsTableConfig(): TableConfig<SetupRow> {
  return {
    rowKey: (r) => r.code,
    rowAriaLabel: (r) => r.code,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.setups.emptyFiltered',
    columns: [
      { key: 'code', header: 'tradeBot.setups.col.code', type: 'custom', customTemplateKey: 'setupCode', width: '2fr', mobilePriority: 1 },
      { key: 'latestRun', header: 'tradeBot.setups.col.result', type: 'custom', customTemplateKey: 'latestRun', width: '2fr', mobilePriority: 2 },
      { key: 'cagrPct', header: 'tradeBot.setups.col.cagr', type: 'number', align: 'end', sortable: true, width: '0.9fr', mobilePriority: 3, cardAside: true, value: (r) => (r.latestRun?.cagrPct == null ? null : formatPercent(r.latestRun.cagrPct)) },
      {
        key: 'maxDrawdownPct', header: 'tradeBot.setups.col.drawdown', type: 'number', align: 'end', width: '0.9fr', hideBelow: 'lg',
        value: (r) => (r.latestRun?.maxDrawdownPct == null ? null : (formatPercent(r.latestRun.maxDrawdownPct))),
        tone: (r) => ((r.latestRun?.maxDrawdownPct ?? 0) > MAX_DRAWDOWN_THRESHOLD ? 'danger' : null),
      },
      { key: 'live30', header: 'tradeBot.setups.col.live30', type: 'custom', customTemplateKey: 'live30', align: 'end', width: '1.2fr', hideBelow: 'lg' },
      { key: 'awaiting', header: 'tradeBot.setups.col.awaiting', type: 'custom', customTemplateKey: 'awaiting', align: 'end', width: '0.7fr', hideBelow: 'md' },
    ],
  };
}

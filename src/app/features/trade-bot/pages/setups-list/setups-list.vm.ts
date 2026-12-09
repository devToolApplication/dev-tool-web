import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatPercent } from '@shared/utils/number-format';
import type { DeltaVsPrevious, SetupRow } from '../../models/setup/setup.model';

export type DeltaTone = 'good' | 'bad' | 'flat';

export interface DeltaVm {
  readonly first: boolean;
  readonly cagr: { readonly value: number; readonly tone: DeltaTone } | null;
  readonly drawdown: { readonly value: number; readonly tone: DeltaTone } | null;
}

const tone = (v: number, higherIsBetter: boolean): DeltaTone => (v === 0 ? 'flat' : v > 0 === higherIsBetter ? 'good' : 'bad');

/** CAGR tăng là tốt; thụt vốn tăng là xấu. `null` (chưa có run trước) → "lần đầu". */
export function toDeltaVm(d: DeltaVsPrevious | null): DeltaVm {
  if (!d) return { first: true, cagr: null, drawdown: null };
  return {
    first: false,
    cagr: { value: d.cagrPct, tone: tone(d.cagrPct, true) },
    drawdown: { value: d.maxDrawdownPct, tone: tone(d.maxDrawdownPct, false) },
  };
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
      { key: 'code', header: 'tradeBot.setups.col.code', type: 'custom', customTemplateKey: 'setupCode', width: '1.9fr', mobilePriority: 1 },
      { key: 'version', header: 'tradeBot.setups.col.version', type: 'text', mono: true, width: '0.6fr', hideBelow: 'lg', value: (r) => (r.approvedVersion ? `v${r.approvedVersion}` : `v${r.latestVersion}`) },
      { key: 'status', header: 'tradeBot.setups.col.status', type: 'custom', customTemplateKey: 'status', width: '1.1fr', hideBelow: 'md' },
      { key: 'latestRun', header: 'tradeBot.setups.col.latestRun', type: 'custom', customTemplateKey: 'latestRun', width: '2fr', mobilePriority: 2 },
      { key: 'cagrPct', header: 'tradeBot.setups.col.cagr', type: 'number', align: 'end', sortable: true, width: '0.9fr', mobilePriority: 3, value: (r) => (r.latestRun?.cagrPct == null ? null : formatPercent(r.latestRun.cagrPct)) },
      {
        key: 'maxDrawdownPct', header: 'tradeBot.setups.col.drawdown', type: 'number', align: 'end', width: '0.9fr', hideBelow: 'lg',
        value: (r) => (r.latestRun?.maxDrawdownPct == null ? null : (formatPercent(r.latestRun.maxDrawdownPct))),
        tone: (r) => ((r.latestRun?.maxDrawdownPct ?? 0) > MAX_DRAWDOWN_THRESHOLD ? 'danger' : null),
      },
      { key: 'profitable', header: 'tradeBot.setups.col.profitable', type: 'number', align: 'end', width: '0.8fr', hideBelow: 'xl', value: (r) => (r.latestRun?.profitableInstrumentsPct == null ? null : (formatPercent(r.latestRun.profitableInstrumentsPct, 0))) },
      { key: 'delta', header: 'tradeBot.setups.col.delta', type: 'custom', customTemplateKey: 'delta', width: '1fr', hideBelow: 'lg' },
      { key: 'live30', header: 'tradeBot.setups.col.live30', type: 'custom', customTemplateKey: 'live30', width: '1.3fr', hideBelow: 'xl' },
      { key: 'awaiting', header: 'tradeBot.setups.col.awaiting', type: 'custom', customTemplateKey: 'awaiting', align: 'end', width: '0.7fr', hideBelow: 'md' },
    ],
  };
}

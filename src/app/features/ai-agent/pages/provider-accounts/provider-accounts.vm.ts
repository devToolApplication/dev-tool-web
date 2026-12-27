import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { accountState, ACCOUNT_STATE_VARIANT, type AccountState } from '../../models/account-state';
import type { ProviderAccount, QuotaWindow } from '../../models/provider-account.model';

export type AccountFilter = 'ALL' | AccountState;
export const ACCOUNT_STATE_LABEL: Record<AccountState, string> = {
  READY: 'aiAgent.state.ready', COOLING: 'aiAgent.state.cooling',
  NEEDS_LOGIN: 'aiAgent.state.needsLogin', DISABLED: 'aiAgent.state.disabled',
};
export function shortWindow(account: ProviderAccount): QuotaWindow | null { return account.windows.filter((window) => window.windowMinutes !== null && window.windowMinutes <= 1440).sort((a, b) => (a.windowMinutes ?? 0) - (b.windowMinutes ?? 0))[0] ?? null; }
export function longWindow(account: ProviderAccount): QuotaWindow | null { return account.windows.filter((window) => window.windowMinutes !== null && window.windowMinutes > 1440).sort((a, b) => (a.windowMinutes ?? 0) - (b.windowMinutes ?? 0))[0] ?? null; }
export function percentText(window: QuotaWindow | null): string { return window ? `${window.usedPercent}%` : '—'; }
export function codexSummary(accounts: readonly ProviderAccount[], now: Date): { ready: number; total: number } { const codex = accounts.filter((account) => account.provider === 'CODEX'); return { ready: codex.filter((account) => accountState(account, now) === 'READY').length, total: codex.length }; }
export function claudeSummary(accounts: readonly ProviderAccount[], now: Date): { ready: number; total: number } | null { const claude = accounts.filter((account) => account.provider === 'CLAUDE'); return claude.length ? { ready: claude.filter((account) => accountState(account, now) === 'READY').length, total: claude.length } : null; }
export function agySummary(accounts: readonly ProviderAccount[], now: Date): { ready: number; total: number } | null { const agy = accounts.filter((account) => account.provider === 'AGY'); return agy.length ? { ready: agy.filter((account) => accountState(account, now) === 'READY').length, total: agy.length } : null; }
export function quickFilters(accounts: readonly ProviderAccount[], now: Date): readonly QuickFilter[] {
  const filters: readonly (readonly [AccountFilter, string])[] = [['ALL', 'aiAgent.filter.all'], ...Object.entries(ACCOUNT_STATE_LABEL) as [AccountState, string][]];
  return filters.map(([id, label]) => ({ id, label, count: id === 'ALL' ? accounts.length : accounts.filter((account) => accountState(account, now) === id).length }));
}
export function filterAccounts(accounts: readonly ProviderAccount[], filter: AccountFilter, now: Date): readonly ProviderAccount[] { return filter === 'ALL' ? accounts : accounts.filter((account) => accountState(account, now) === filter); }
export function buildAccountsTableConfig(now: Date, busyId: string | null): TableConfig<ProviderAccount> {
  return {
    rowKey: (row) => row.id, mobileLayout: 'cards',
    columns: [
      { key: 'label', header: 'aiAgent.table.account', type: 'custom', value: (row) => `${row.label} · ${row.authType}${row.plan ? ` · ${row.plan}` : ''}`, width: '2fr', mobilePriority: 1 },
      { key: 'provider', header: 'aiAgent.table.provider', type: 'custom', value: (row) => row.provider, mobilePriority: 2 },
      { key: 'status', header: 'aiAgent.table.status', width: 'minmax(10rem, 1.2fr)', type: 'custom', value: (row) => row.status, mobilePriority: 3, tone: (row) => ACCOUNT_STATE_VARIANT[accountState(row, now)] },
      { key: 'short', header: 'aiAgent.table.fiveHour', type: 'custom', value: (row) => percentText(shortWindow(row)), hideBelow: 'md', mobilePriority: 3 },
      { key: 'long', header: 'aiAgent.table.weekly', type: 'custom', value: (row) => percentText(longWindow(row)), hideBelow: 'md', mobilePriority: 3 },
      { key: 'running', header: 'aiAgent.table.running', type: 'custom', value: (row) => `${row.running}/${row.maxConcurrent}`, hideBelow: 'lg', mobilePriority: 3 },
      { key: 'lastUsed', header: 'aiAgent.table.lastUsed', type: 'custom', value: (row) => row.lastUsedAt ?? '—', hideBelow: 'lg' },
    ],
    rowActions: [
      { id: 'edit', icon: 'pi pi-pencil', label: 'aiAgent.action.edit', disabled: (row) => busyId === row.id },
      { id: 'relogin', icon: 'pi pi-refresh', label: 'aiAgent.action.relogin', visible: (row) => row.authType === 'LOGIN', disabled: (row) => busyId === row.id },
      { id: 'vault', icon: 'pi pi-lock', label: 'aiAgent.action.openVault', visible: (row) => !!row.credentialId },
    ],
  };
}

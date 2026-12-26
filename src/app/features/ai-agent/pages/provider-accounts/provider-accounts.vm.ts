import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { AccountState } from '../../models/account-state';
import type { ProviderAccount, QuotaWindow } from '../../models/provider-account.model';

export type AccountFilter = 'ALL' | AccountState;
export function shortWindow(_account: ProviderAccount): QuotaWindow | null { throw new Error('not implemented'); }
export function longWindow(_account: ProviderAccount): QuotaWindow | null { throw new Error('not implemented'); }
export function percentText(_window: QuotaWindow | null): string { throw new Error('not implemented'); }
export function codexSummary(_accounts: readonly ProviderAccount[], _now: Date): { ready: number; total: number } { throw new Error('not implemented'); }
export function quickFilters(_accounts: readonly ProviderAccount[], _now: Date): readonly QuickFilter[] { throw new Error('not implemented'); }
export function filterAccounts(_accounts: readonly ProviderAccount[], _filter: AccountFilter, _now: Date): readonly ProviderAccount[] { throw new Error('not implemented'); }
export function buildAccountsTableConfig(_now: Date, _busyId: string | null): TableConfig<ProviderAccount> { throw new Error('not implemented'); }

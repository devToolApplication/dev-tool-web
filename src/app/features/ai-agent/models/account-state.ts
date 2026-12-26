import type { ProviderAccount } from './provider-account.model';

export type AccountState = 'READY' | 'COOLING' | 'NEEDS_LOGIN' | 'DISABLED';

export const ACCOUNT_STATE_VARIANT: Record<AccountState, 'success' | 'warning' | 'danger' | 'muted'> = {
  READY: 'success',
  COOLING: 'warning',
  NEEDS_LOGIN: 'danger',
  DISABLED: 'muted',
};

export function accountState(_account: ProviderAccount, _now: Date): AccountState {
  throw new Error('not implemented');
}

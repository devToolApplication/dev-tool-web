import type { ProviderAccount } from './provider-account.model';

export type AccountState = 'READY' | 'COOLING' | 'NEEDS_LOGIN' | 'DISABLED';

export const ACCOUNT_STATE_VARIANT: Record<AccountState, 'success' | 'warning' | 'danger' | 'muted'> = {
  READY: 'success',
  COOLING: 'warning',
  NEEDS_LOGIN: 'danger',
  DISABLED: 'muted',
};

export function accountState(account: ProviderAccount, now: Date): AccountState {
  if (account.status === 'DISABLED') return 'DISABLED';
  if (account.status === 'NEEDS_LOGIN') return 'NEEDS_LOGIN';
  return account.cooldownUntil && Date.parse(account.cooldownUntil) > now.getTime() ? 'COOLING' : 'READY';
}

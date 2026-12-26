import { describe, expect, it } from 'vitest';
import type { ProviderAccount } from './provider-account.model';
import { accountState } from './account-state';

const base: ProviderAccount = {
  id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
  credentialId: null,
  maxConcurrent: 3, running: 0, cooldownUntil: null, plan: null, windows: [],
  quotaReadAt: null, lastUsedAt: null, createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
};
const now = new Date('2026-12-26T12:00:00.000Z');

describe('accountState', () => {
  it('DISABLED → DISABLED', () => expect(accountState({ ...base, status: 'DISABLED' }, now)).toBe('DISABLED'));
  it('NEEDS_LOGIN → NEEDS_LOGIN', () => expect(accountState({ ...base, status: 'NEEDS_LOGIN' }, now)).toBe('NEEDS_LOGIN'));
  it('ACTIVE with future cooldownUntil → COOLING', () => expect(accountState({ ...base, cooldownUntil: '2026-12-26T12:01:00.000Z' }, now)).toBe('COOLING'));
  it('ACTIVE with past cooldownUntil → READY', () => expect(accountState({ ...base, cooldownUntil: '2026-12-26T11:59:00.000Z' }, now)).toBe('READY'));
  it('ACTIVE with null cooldownUntil → READY', () => expect(accountState(base, now)).toBe('READY'));
});

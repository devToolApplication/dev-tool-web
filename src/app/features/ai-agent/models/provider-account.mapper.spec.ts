import { describe, expect, it } from 'vitest';
import { toProviderAccount } from './provider-account.mapper';

describe('toProviderAccount', () => {
  it('preserves windows', () => {
    const windows = [{ usedPercent: 37, windowMinutes: 300, resetsAt: '2026-12-26T12:00:00.000Z' }];
    expect(toProviderAccount({
      id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
      maxConcurrent: 3, running: 0, windows, createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
    }).windows).toEqual(windows);
  });

  it('maps absent nullable fields to null', () => {
    expect(toProviderAccount({
      id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
      maxConcurrent: 3, running: 0, createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
    })).toMatchObject({ credentialId: null, cooldownUntil: null, plan: null, windows: [], quotaReadAt: null, lastUsedAt: null });
  });
});

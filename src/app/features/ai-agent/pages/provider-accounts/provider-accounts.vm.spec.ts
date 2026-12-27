import { describe, expect, it } from 'vitest';
import type { ProviderAccount } from '../../models/provider-account.model';
import {
  ACCOUNT_STATE_LABEL, agySummary, buildAccountsTableConfig, claudeSummary, codexSummary, filterAccounts, longWindow, percentText, quickFilters, shortWindow,
} from './provider-accounts.vm';
import translations from '../../../../core/i18n/features/ai-agent.i18n.json';

const account = (overrides: Partial<ProviderAccount> = {}): ProviderAccount => ({
  id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
  credentialId: null,
  maxConcurrent: 3, running: 0, cooldownUntil: null, plan: null,
  windows: [
    { usedPercent: 21, windowMinutes: 300, resetsAt: '2026-12-26T13:00:00.000Z' },
    { usedPercent: 62, windowMinutes: 10080, resetsAt: '2027-01-02T00:00:00.000Z' },
  ],
  quotaReadAt: '2026-12-26T11:00:00.000Z', lastUsedAt: null,
  createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z', ...overrides,
});
const now = new Date('2026-12-26T12:00:00.000Z');

describe('provider accounts view model', () => {
  it('picks the 5h and weekly windows by length', () => {
    const row = account();
    expect(shortWindow(row)).toEqual(row.windows[0]);
    expect(longWindow(row)).toEqual(row.windows[1]);
  });
  it('an account without quota shows a dash, not 0%', () => {
    expect(percentText(null)).toBe('—');
  });
  it('formats a known quota as a percentage', () => {
    expect(percentText({ usedPercent: 37, windowMinutes: 300, resetsAt: null })).toBe('37%');
  });
  it('counts ready codex accounts', () => {
    expect(codexSummary([
      account({ id: 'ready' }), account({ id: 'cooling', cooldownUntil: '2026-12-26T13:00:00.000Z' }),
      account({ id: 'other-provider', provider: 'CLAUDE' }),
    ], now)).toEqual({ ready: 1, total: 2 });
  });
  it('summarizes Claude accounts and reports router fallback when none exist', () => {
    const claude = [account({ id: 'claude-ready', provider: 'CLAUDE' }), account({ id: 'claude-disabled', provider: 'CLAUDE', status: 'DISABLED' })];
    expect(claudeSummary(claude, now)).toEqual({ ready: 1, total: 2 });
    expect(claudeSummary([], now)).toBeNull();
  });
  it('summarizes AGY ready accounts and reports no accounts when empty', () => {
    const agy = [account({ id: 'agy-ready', provider: 'AGY' }), account({ id: 'agy-disabled', provider: 'AGY', status: 'DISABLED' })];
    expect(agySummary(agy, now)).toEqual({ ready: 1, total: 2 });
    expect(agySummary([], now)).toBeNull();
    expect(translations.vi['aiAgent.summary.noAccounts']).toBe('Chưa có tài khoản');
    expect(translations.en['aiAgent.summary.noAccounts']).toBe('No accounts');
  });
  it('filters by state and counts each filter', () => {
    const rows = [
      account({ id: 'ready' }), account({ id: 'cooling', cooldownUntil: '2026-12-26T13:00:00.000Z' }),
      account({ id: 'login', status: 'NEEDS_LOGIN' }), account({ id: 'disabled', status: 'DISABLED' }),
    ];
    expect(filterAccounts(rows, 'ALL', now).map((row) => row.id)).toEqual(['ready', 'cooling', 'login', 'disabled']);
    expect(filterAccounts(rows, 'NEEDS_LOGIN', now).map((row) => row.id)).toEqual(['login']);
    expect(quickFilters(rows, now).map(({ id, count }) => [id, count])).toEqual([
      ['ALL', 4], ['READY', 1], ['COOLING', 1], ['NEEDS_LOGIN', 1], ['DISABLED', 1],
    ]);
  });
  it('only login accounts get the re-login action', () => {
    const config = buildAccountsTableConfig(now, null);
    const relogin = config.rowActions?.find((action) => action.id === 'relogin');
    expect(relogin?.visible?.(account({ authType: 'LOGIN' }))).toBe(true);
    expect(relogin?.visible?.(account({ authType: 'API_KEY' }))).toBe(false);
  });

  it('only accounts with a credential show the vault action', () => {
    const action = buildAccountsTableConfig(now, null).rowActions?.find((item) => item.id === 'vault');
    expect(action?.visible?.(account({ credentialId: 'cred-1' }))).toBe(true);
    expect(action?.visible?.(account({ credentialId: null }))).toBe(false);
  });

  it('has a translation for every state and filter label', () => {
    const keys = [...Object.values(ACCOUNT_STATE_LABEL), ...quickFilters([], now).map((filter) => filter.label)];
    for (const key of keys) {
      expect(translations.vi).toHaveProperty([key]);
      expect(translations.en).toHaveProperty([key]);
    }
  });

  it('uses the page templates and keeps quota on mobile cards', () => {
    const columns = buildAccountsTableConfig(now, null).columns;
    for (const key of ['label', 'provider', 'status', 'short', 'long', 'lastUsed']) {
      expect(columns.find((column) => column.key === key)?.type).toBe('custom');
    }
    for (const key of ['short', 'long', 'running']) {
      expect(columns.find((column) => column.key === key)?.mobilePriority).toBeDefined();
    }
  });
});

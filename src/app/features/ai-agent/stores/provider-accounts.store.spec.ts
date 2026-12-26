import { TestBed } from '@angular/core/testing';
import type { WritableSignal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { beforeEach, afterEach } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import type { ProviderAccount } from '../models/provider-account.model';
import { ProviderAccountsStore } from './provider-accounts.store';

const row: ProviderAccount = {
  id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
  maxConcurrent: 3, running: 0, cooldownUntil: null, plan: null, windows: [], quotaReadAt: null,
  lastUsedAt: null, createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
};

describe('ProviderAccountsStore', () => {
  const api = { list: vi.fn(), createApiKey: vi.fn(), update: vi.fn(), remove: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => { TestBed.resetTestingModule(); });
  const create = () => {
    TestBed.configureTestingModule({ providers: [ProviderAccountsStore,
      { provide: ProviderAccountsApiService, useValue: api }, { provide: ToastService, useValue: toast }] });
    return TestBed.inject(ProviderAccountsStore);
  };

  it('load exposes accounts, and the backend message on failure', () => {
    api.list.mockReturnValueOnce(of([row])).mockReturnValueOnce(throwError(() => ({ error: { errorMessage: 'Provider service unavailable' } })));
    const store = create();
    store.load();
    expect(store.accounts()).toEqual([row]);
    store.load();
    expect(store.error()).toBe('Provider service unavailable');
  });

  it('a successful change reloads the list', async () => {
    api.update.mockReturnValue(of(row));
    api.list.mockReturnValue(of([row]));
    const store = create();
    await expect(store.update('acct-1', { label: 'New name' })).resolves.toBe(true);
    expect(api.list).toHaveBeenCalled();
  });

  it('a failed change returns false and keeps the list', async () => {
    api.update.mockReturnValue(throwError(() => ({ error: { errorMessage: 'Update rejected' } })));
    const store = create();
    (store.accounts as WritableSignal<readonly ProviderAccount[]>).set([row]);
    await expect(store.update('acct-1', { label: 'New name' })).resolves.toBe(false);
    expect(store.accounts()).toEqual([row]);
  });

  it('shows the backend errorMessage for a failed change', async () => {
    api.update.mockReturnValue(throwError(() => ({ error: { errorMessage: 'Provider rejected update' } })));
    const store = create();
    await store.update('acct-1', { label: 'New name' });
    expect(toast.error).toHaveBeenCalledWith('Provider rejected update');
  });
});

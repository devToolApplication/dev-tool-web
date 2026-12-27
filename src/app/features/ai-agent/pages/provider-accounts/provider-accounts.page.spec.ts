import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { ProviderAccount } from '../../models/provider-account.model';
import { AccountLoginStore } from '../../stores/account-login.store';
import { ProviderAccountsStore } from '../../stores/provider-accounts.store';
import { beforeEach } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@core/notifications/toast.service';
import { I18nService } from '@core/i18n/i18n.service';
import { VaultLinkStore } from '../../stores/vault-link.store';
import { ProviderAccountsPage } from './provider-accounts.page';

const row: ProviderAccount = {
  id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
  credentialId: null,
  maxConcurrent: 3, running: 0, cooldownUntil: null, plan: null, windows: [], quotaReadAt: null,
  lastUsedAt: null, createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
};

describe('ProviderAccountsPage', () => {
  const store = { load: vi.fn(), remove: vi.fn() };
  const loginStore = { start: vi.fn(), cancel: vi.fn(), state: vi.fn((): { step: string; accountId?: string | null; accountEmail?: string | null } => ({ step: 'FORM' })) };
  const vault = { begin: vi.fn(), reset: vi.fn(), save: vi.fn(), retry: vi.fn(), state: vi.fn(() => ({ step: 'IDLE' })) };
  const router = { navigate: vi.fn() };
  const confirm = { confirm: vi.fn() };
  const toast = { info: vi.fn(), error: vi.fn() };
  beforeEach(() => { vi.clearAllMocks(); });
  const create = () => {
    TestBed.configureTestingModule({ providers: [
      { provide: ProviderAccountsStore, useValue: store }, { provide: AccountLoginStore, useValue: loginStore },
      { provide: VaultLinkStore, useValue: vault }, { provide: Router, useValue: router },
      { provide: ConfirmDialogService, useValue: confirm }, { provide: ToastService, useValue: toast },
      { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
    ] });
    TestBed.overrideComponent(ProviderAccountsPage, { set: { template: '' } });
    return TestBed.createComponent(ProviderAccountsPage).componentInstance as unknown as {
      onRowAction(event: { id: string; row: ProviderAccount }): void;
      onEdit(account: ProviderAccount): void;
    };
  };

  it('loads on open', () => {
    create();
    expect(store.load).toHaveBeenCalled();
  });
  it('opens the drawer for the edited row', () => {
    const page = create();
    page.onEdit(row);
    expect((page as unknown as { editing: () => ProviderAccount | null }).editing()).toEqual(row);
  });
  it('a re-login row action starts the login dialog with that account', () => {
    const page = create();
    page.onRowAction({ id: 'relogin', row });
    expect((page as unknown as { initialLabel: () => string }).initialLabel()).toBe('Work');
  });

  it('a re-login row action preserves AGY as the selected provider', () => {
    const page = create();
    page.onRowAction({ id: 'relogin', row: { ...row, provider: 'AGY' } });
    expect((page as unknown as { initialProvider: () => string }).initialProvider()).toBe('AGY');
  });

  it('an AGY login links its Google credential to google.com', async () => {
    const page = create() as unknown as {
      onLoginStarted(input: { provider: 'AGY'; label: string; method: 'CODE' }): Promise<void>;
      onLoginDone(expected: string | null, created: string | null, email: string | null): void;
    };
    await page.onLoginStarted({ provider: 'AGY', label: 'AGY work', method: 'CODE' });
    page.onLoginDone(null, 'agy-account', 'user@gmail.com');
    expect(vault.begin).toHaveBeenCalledWith({ accountId: 'agy-account', label: 'AGY work', email: 'user@gmail.com', site: 'google.com' });
  });

  it('warns when re-login created a different account', () => {
    const page = create() as unknown as { onLoginDone(expected: string, created: string): void };
    page.onLoginDone('acct-1', 'acct-2');
    expect(toast.info).toHaveBeenCalledWith('aiAgent.login.otherAccount');
  });

  it('a completed login starts the vault step and keeps the dialog open', () => {
    loginStore.state.mockReturnValue({ step: 'DONE', accountId: 'acct-new', accountEmail: 'user@example.com' });
    const page = create() as unknown as { onLoginDone(expected: string | null, created: string | null, email: string | null): void; loginOpen: (() => boolean) & { set(value: boolean): void } };
    page.loginOpen.set(true);
    page.onLoginDone(null, 'acct-new', 'user@example.com');
    expect(vault.begin).toHaveBeenCalledWith({ accountId: 'acct-new', label: '', email: 'user@example.com', site: 'chatgpt.com' });
    expect(page.loginOpen()).toBe(true);
  });

  it('without an email the dialog closes as before', () => {
    loginStore.state.mockReturnValue({ step: 'DONE', accountId: 'acct-new', accountEmail: null });
    const page = create() as unknown as { onLoginDone(expected: string | null, created: string | null, email: string | null): void; loginOpen(): boolean };
    page.onLoginDone(null, 'acct-new', null);
    expect(page.loginOpen()).toBe(false);
    expect(vault.begin).not.toHaveBeenCalled();
  });

  it('closing resets the vault step', () => {
    const page = create() as unknown as { onLoginClosed(): void };
    page.onLoginClosed();
    expect(vault.reset).toHaveBeenCalledOnce();
    expect(loginStore.cancel).toHaveBeenCalledOnce();
    expect(store.load).toHaveBeenCalledTimes(2);
  });

  it('resets the vault step when the page is destroyed', () => {
    TestBed.configureTestingModule({ providers: [
      { provide: ProviderAccountsStore, useValue: store }, { provide: AccountLoginStore, useValue: loginStore },
      { provide: VaultLinkStore, useValue: vault }, { provide: Router, useValue: router },
      { provide: ConfirmDialogService, useValue: confirm }, { provide: ToastService, useValue: toast },
      { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
    ] });
    TestBed.overrideComponent(ProviderAccountsPage, { set: { template: '' } });
    const fixture = TestBed.createComponent(ProviderAccountsPage);
    fixture.destroy();
    expect(vault.reset).toHaveBeenCalledOnce();
    expect(loginStore.cancel).toHaveBeenCalledOnce();
  });

  it('the vault action opens the entry', () => {
    const page = create();
    page.onRowAction({ id: 'vault', row: { ...row, credentialId: 'cred-1' } });
    expect(router.navigate).toHaveBeenCalledWith(['/tool-mcrs/credentials'], { queryParams: { view: 'cred-1' } });
  });

  it('deletes only after confirmation', async () => {
    const page = create() as unknown as { onDelete(account: ProviderAccount): Promise<void> };
    confirm.confirm.mockResolvedValueOnce(false);
    await page.onDelete(row);
    expect(store.remove).not.toHaveBeenCalled();
    expect(confirm.confirm.mock.calls[0]?.[0]).toMatchObject({ variant: 'danger' });
    confirm.confirm.mockResolvedValueOnce(true);
    await page.onDelete(row);
    expect(store.remove).toHaveBeenCalledWith('acct-1');
  });

  it('closes the drawer once its account is deleted, not when deleting fails', async () => {
    const page = create() as unknown as {
      onEdit(account: ProviderAccount): void; onDelete(account: ProviderAccount): Promise<void>; editing(): ProviderAccount | null;
    };
    page.onEdit(row);
    confirm.confirm.mockResolvedValue(true);
    store.remove.mockResolvedValueOnce(false);
    await page.onDelete(row);
    expect(page.editing()).toEqual(row);
    store.remove.mockResolvedValueOnce(true);
    await page.onDelete(row);
    expect(page.editing()).toBeNull();
  });
});

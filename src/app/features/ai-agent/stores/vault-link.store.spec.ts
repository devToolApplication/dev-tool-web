import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import { CredentialVaultApiService } from '../api/credential-vault-api.service';
import type { NewVaultEntry, VaultEntry } from '../models/vault-entry.model';
import { VaultLinkStore } from './vault-link.store';

const entry: VaultEntry = { id: 'cred-1', site: 'https://www.chatgpt.com/auth', username: 'owner@example.test' };
const target = { accountId: 'acct-1', label: 'Owner', email: 'owner@example.test', site: 'chatgpt.com' as const };

describe('VaultLinkStore', () => {
  const vault = { findByLogin: vi.fn(), create: vi.fn() };
  const accounts = { update: vi.fn() };
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => TestBed.resetTestingModule());
  const create = () => {
    TestBed.configureTestingModule({ providers: [VaultLinkStore,
      { provide: CredentialVaultApiService, useValue: vault },
      { provide: ProviderAccountsApiService, useValue: accounts }] });
    return TestBed.inject(VaultLinkStore);
  };

  it('links an existing entry without asking', async () => {
    vault.findByLogin.mockReturnValue(of(entry));
    accounts.update.mockReturnValue(of({}));
    const store = create();
    await store.begin(target);
    expect(accounts.update).toHaveBeenCalledWith('acct-1', { credentialId: 'cred-1' });
    expect(store.state()).toEqual({ step: 'LINKED', existed: true });
  });

  it('retries linking an existing entry after account update fails with 403', async () => {
    vault.findByLogin.mockReturnValue(of(entry));
    accounts.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 403 }))).mockReturnValueOnce(of({}));
    const store = create();
    await store.begin(target);
    expect(store.state()).toEqual({ step: 'FAILED', message: 'aiAgent.vault.error', retryable: true });
    await store.retry();
    expect(vault.findByLogin).toHaveBeenCalledTimes(2);
    expect(accounts.update).toHaveBeenCalledTimes(2);
    expect(store.state()).toEqual({ step: 'LINKED', existed: true });
  });

  it('asks for a password when the vault has none, then creates and links', async () => {
    vault.findByLogin.mockReturnValue(of(null));
    vault.create.mockImplementation((value: NewVaultEntry) => of({ id: 'cred-new', ...value }));
    accounts.update.mockReturnValue(of({}));
    const store = create();
    await store.begin(target);
    expect(store.state()).toEqual({ step: 'FORM', email: target.email, saving: false, error: null, totpError: null });
    await store.save({ password: 'secret', totp: '' });
    expect(vault.create).toHaveBeenCalledWith({ title: 'Owner', site: 'chatgpt.com', username: target.email, password: 'secret', totp: '' });
    expect(accounts.update).toHaveBeenCalledWith('acct-1', { credentialId: 'cred-new' });
    expect(store.state()).toEqual({ step: 'LINKED', existed: false });
    expect(JSON.stringify(store.state())).not.toContain('secret');
  });

  it('uses the Claude site when finding and creating a Claude vault entry', async () => {
    vault.findByLogin.mockReturnValue(of(null));
    vault.create.mockImplementation((value: NewVaultEntry) => of({ id: 'cred-claude', ...value }));
    accounts.update.mockReturnValue(of({}));
    const store = create();
    await store.begin({ ...target, site: 'claude.ai' });
    expect(vault.findByLogin).toHaveBeenCalledWith(target.email, 'claude.ai');
    await store.save({ password: 'secret', totp: '' });
    expect(vault.create).toHaveBeenCalledWith({ title: 'Owner', site: 'claude.ai', username: target.email, password: 'secret', totp: '' });
  });

  it('a 409 on save links the existing entry', async () => {
    vault.findByLogin.mockReturnValueOnce(of(null)).mockReturnValueOnce(of(entry));
    vault.create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    accounts.update.mockReturnValue(of({}));
    const store = create();
    await store.begin(target);
    await store.save({ password: 'secret', totp: '' });
    expect(accounts.update).toHaveBeenCalledWith('acct-1', { credentialId: 'cred-1' });
    expect(store.state()).toEqual({ step: 'LINKED', existed: true });
  });

  it('saving again after a failed link ends linked', async () => {
    vault.findByLogin.mockReturnValueOnce(of(null)).mockReturnValueOnce(of(entry));
    vault.create.mockReturnValueOnce(of({ ...entry, id: 'cred-new' })).mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409 })));
    accounts.update.mockReturnValueOnce(throwError(() => new Error('update failed'))).mockReturnValueOnce(of({}));
    const store = create();
    await store.begin(target);
    await store.save({ password: 'secret', totp: '' });
    expect(store.state()).toMatchObject({ step: 'FORM', error: 'aiAgent.vault.error' });
    await store.save({ password: 'secret', totp: '' });
    expect(store.state()).toEqual({ step: 'LINKED', existed: true });
  });

  it('a 403 is not retryable', async () => {
    vault.findByLogin.mockReturnValue(of(null));
    vault.create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    const store = create();
    await store.begin(target);
    await store.save({ password: 'secret', totp: '' });
    expect(store.state()).toEqual({ step: 'FAILED', message: 'aiAgent.vault.noPermission', retryable: false });
  });

  it('TOOL_11 with a 2FA key puts the error on that field', async () => {
    vault.findByLogin.mockReturnValue(of(null));
    vault.create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errorCode: 'TOOL_11' } })));
    const store = create();
    await store.begin(target);
    await store.save({ password: 'secret', totp: 'bad' });
    expect(store.state()).toMatchObject({ step: 'FORM', totpError: 'aiAgent.vault.totpInvalid' });
  });

  it('other failures can be retried', async () => {
    vault.findByLogin.mockReturnValueOnce(throwError(() => new Error('offline'))).mockReturnValueOnce(of(entry));
    accounts.update.mockReturnValue(of({}));
    const store = create();
    await store.begin(target);
    expect(store.state()).toEqual({ step: 'FAILED', message: 'aiAgent.vault.error', retryable: true });
    await store.retry();
    expect(vault.findByLogin).toHaveBeenCalledTimes(2);
    expect(store.state()).toEqual({ step: 'LINKED', existed: true });
  });

  it('a reply after reset is ignored', async () => {
    const pending = new Subject<VaultEntry | null>();
    vault.findByLogin.mockReturnValue(pending);
    const store = create();
    const beginning = store.begin(target);
    store.reset();
    pending.next(entry);
    pending.complete();
    await beginning;
    expect(store.state()).toEqual({ step: 'IDLE' });
    expect(accounts.update).not.toHaveBeenCalled();
  });
});

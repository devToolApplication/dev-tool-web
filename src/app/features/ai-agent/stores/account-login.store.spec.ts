import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import { ToastService } from '@core/notifications/toast.service';
import type { DeviceLogin } from '../models/provider-account.model';
import { AccountLoginStore } from './account-login.store';

const pending: DeviceLogin = {
  loginId: 'login-1', status: 'PENDING', verificationUrl: 'https://auth.example/activate',
  userCode: 'ABCD-EFGH', expiresAt: '2026-12-26T12:05:00.000Z', accountId: null, errorMessage: null,
};

describe('AccountLoginStore', () => {
  const api = { startLogin: vi.fn(), getLogin: vi.fn(), cancelLogin: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  const create = () => {
    TestBed.configureTestingModule({ providers: [AccountLoginStore,
      { provide: ProviderAccountsApiService, useValue: api }, { provide: ToastService, useValue: toast }] });
    return TestBed.inject(AccountLoginStore);
  };
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); api.cancelLogin.mockReturnValue(of(undefined)); });
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });

  it('polls every 3 seconds until completed', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.getLogin.mockReturnValue(of({ ...pending, status: 'COMPLETED', accountId: 'acct-1' }));
    const store = create();
    await store.start({ label: 'Work', maxConcurrent: 3 });
    expect(store.state()).toEqual({ step: 'WAITING', login: pending });
    await vi.advanceTimersByTimeAsync(3000);
    expect(api.getLogin).toHaveBeenCalledWith('login-1');
    expect(store.state()).toEqual({ step: 'DONE', accountId: 'acct-1' });
    await vi.advanceTimersByTimeAsync(6000);
    expect(api.getLogin).toHaveBeenCalledTimes(1);
  });

  it('expired and failed stop polling', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.getLogin.mockReturnValueOnce(of({ ...pending, status: 'EXPIRED' }));
    const store = create();
    await store.start({ label: 'Work' });
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.state()).toEqual({ step: 'EXPIRED' });
    await vi.advanceTimersByTimeAsync(3000);
    expect(api.getLogin).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    api.startLogin.mockReturnValue(of(pending));
    api.getLogin.mockReturnValue(of({ ...pending, status: 'FAILED', errorMessage: 'Approval failed' }));
    const failed = create();
    await failed.start({ label: 'Work' });
    await vi.advanceTimersByTimeAsync(3000);
    expect(failed.state()).toEqual({ step: 'FAILED', message: 'Approval failed' });
  });

  it('cancel stops polling and cancels on the server', async () => {
    api.startLogin.mockReturnValue(of(pending));
    const store = create();
    await store.start({ label: 'Work' });
    store.cancel();
    await vi.advanceTimersByTimeAsync(6000);
    expect(store.state()).toEqual({ step: 'FORM' });
    expect(api.cancelLogin).toHaveBeenCalledWith('login-1');
    expect(api.getLogin).not.toHaveBeenCalled();
  });

  it('destroying the store while waiting cancels too', async () => {
    api.startLogin.mockReturnValue(of(pending));
    const store = create();
    await store.start({ label: 'Work' });
    TestBed.resetTestingModule();
    expect(api.cancelLogin).toHaveBeenCalledWith('login-1');
  });

  it('a network error keeps polling, a 404 fails', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.getLogin
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })))
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404, error: { errorMessage: 'Login no longer exists' } })));
    const store = create();
    await store.start({ label: 'Work' });
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.state().step).toBe('WAITING');
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.state()).toEqual({ step: 'FAILED', message: 'Login no longer exists' });
  });

  it('cancelling while the login is still starting cancels it on the server', async () => {
    const response = new Subject<DeviceLogin>();
    api.startLogin.mockReturnValue(response);
    const store = create();
    const started = store.start({ label: 'Work' });
    store.cancel();
    response.next(pending);
    response.complete();
    await started;
    expect(store.state()).toEqual({ step: 'FORM' });
    expect(api.cancelLogin).toHaveBeenCalledWith('login-1');
    await vi.advanceTimersByTimeAsync(6000);
    expect(api.getLogin).not.toHaveBeenCalled();
  });
});

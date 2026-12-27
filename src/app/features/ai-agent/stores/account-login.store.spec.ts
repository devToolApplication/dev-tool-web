import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import { ToastService } from '@core/notifications/toast.service';
import type { DeviceLogin } from '../models/provider-account.model';
import { AccountLoginStore } from './account-login.store';

const pending: DeviceLogin = {
  loginId: 'login-1', status: 'PENDING', method: 'CALLBACK', authUrl: 'https://auth.example/login',
  accountEmail: null, verificationUrl: null, userCode: null,
  expiresAt: '2026-12-26T12:05:00.000Z', accountId: null, errorMessage: null,
};

describe('AccountLoginStore', () => {
  const api = { startLogin: vi.fn(), getLogin: vi.fn(), cancelLogin: vi.fn(), submitCallback: vi.fn(), submitCode: vi.fn() };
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
    api.getLogin.mockReturnValue(of({ ...pending, status: 'COMPLETED', accountId: 'acct-1', accountEmail: 'user@example.com' }));
    const store = create();
    await store.start({ label: 'Work', maxConcurrent: 3 });
    expect(store.state()).toEqual({ step: 'WAITING', login: pending });
    await vi.advanceTimersByTimeAsync(3000);
    expect(api.getLogin).toHaveBeenCalledWith('login-1');
    expect(store.state()).toEqual({ step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
    await vi.advanceTimersByTimeAsync(6000);
    expect(api.getLogin).toHaveBeenCalledTimes(1);
  });

  it('submits the Claude code and polls until the server completes login', async () => {
    const codePending: DeviceLogin = { ...pending, method: 'CODE', authUrl: 'https://claude.ai/login' };
    api.startLogin.mockReturnValue(of(codePending));
    api.submitCode.mockReturnValue(of(codePending));
    api.getLogin.mockReturnValue(of({ ...codePending, status: 'FAILED', errorMessage: 'Rejected code' }));
    const store = create();
    await store.start({ provider: 'CLAUDE', label: 'Claude work', method: 'CODE' });
    await store.submitCode('login-1', 'secret');
    expect(api.submitCode).toHaveBeenCalledWith('login-1', 'secret');
    expect(store.state().step).toBe('WAITING');
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.state()).toEqual({ step: 'FAILED', message: 'Rejected code' });
  });

  it('moves to FAILED when code submission returns FAILED', async () => {
    const codePending: DeviceLogin = { ...pending, method: 'CODE' };
    api.startLogin.mockReturnValue(of(codePending));
    api.submitCode.mockReturnValue(of({ ...codePending, status: 'FAILED', errorMessage: 'Rejected code' }));
    const store = create();
    await store.start({ provider: 'CLAUDE', label: 'Claude work', method: 'CODE' });
    await store.submitCode('login-1', 'secret');
    expect(store.state()).toEqual({ step: 'FAILED', message: 'Rejected code' });
  });

  it('submitting a link keeps waiting until the poll says completed', async () => {
    const callbackPending = { ...pending, accountEmail: null };
    api.startLogin.mockReturnValue(of(callbackPending));
    api.submitCallback.mockReturnValue(of(callbackPending));
    api.getLogin.mockReturnValue(of({ ...callbackPending, status: 'COMPLETED', accountId: 'acct-1', accountEmail: 'user@example.com' }));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('http://127.0.0.1:1455/auth/callback?code=x&state=y');
    expect(store.state()).toEqual({ step: 'WAITING', login: callbackPending, submitting: true, callbackError: null });
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.state()).toEqual({ step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
  });

  it('does not resubmit an accepted link while waiting for the poll', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.submitCallback.mockReturnValue(of(pending));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('callback');
    await store.submitCallback('callback-again');
    expect(store.state()).toEqual({ step: 'WAITING', login: pending, submitting: true, callbackError: null });
    expect(api.submitCallback).toHaveBeenCalledTimes(1);
  });

  it('applies a completed callback response immediately', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.submitCallback.mockReturnValue(of({ ...pending, status: 'COMPLETED', accountId: 'acct-1', accountEmail: 'user@example.com' }));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('callback');
    expect(store.state()).toEqual({ step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
  });

  it('an invalid link shows aiAgent.login.callbackInvalid and keeps waiting', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.submitCallback.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errorCode: 'ACCOUNT_07' } })));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('invalid');
    expect(store.state()).toEqual({ step: 'WAITING', login: pending, submitting: false, callbackError: 'aiAgent.login.callbackInvalid' });
  });

  it('a callback server error shows its message instead of blaming the link', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.submitCallback.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502, error: { errorMessage: 'Gateway unavailable' } })));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('callback');
    expect(store.state()).toEqual({ step: 'WAITING', login: pending, submitting: false, callbackError: 'Gateway unavailable' });
  });

  it('a callback network failure uses the callback error message', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.submitCallback.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('callback');
    expect(store.state()).toEqual({ step: 'WAITING', login: pending, submitting: false, callbackError: 'aiAgent.login.callbackError' });
  });

  it('a completed login without accountEmail ends DONE with null email', async () => {
    const { accountEmail: _accountEmail, ...completed } = { ...pending, status: 'COMPLETED' as const, accountId: 'acct-1' };
    api.startLogin.mockReturnValue(of(pending));
    api.getLogin.mockReturnValue(of(completed));
    const store = create();
    await store.start({ label: 'Work' });
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.state()).toEqual({ step: 'DONE', accountId: 'acct-1', accountEmail: null });
  });

  it('a login that no longer exists ends FAILED', async () => {
    api.startLogin.mockReturnValue(of(pending));
    api.submitCallback.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { errorMessage: 'Login no longer exists' } })));
    const store = create();
    await store.start({ label: 'Work', method: 'CALLBACK' });
    await store.submitCallback('callback');
    expect(store.state()).toEqual({ step: 'FAILED', message: 'Login no longer exists' });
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

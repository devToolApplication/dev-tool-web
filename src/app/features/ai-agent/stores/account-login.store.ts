import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Signal } from '@angular/core';
import { EMPTY, catchError, exhaustMap, firstValueFrom, Subscription, takeWhile, timer } from 'rxjs';
import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import type { DeviceLogin, NewLogin } from '../models/provider-account.model';

export type LoginState =
  | { readonly step: 'FORM' }
  | { readonly step: 'WAITING'; readonly login: DeviceLogin; readonly submitting?: boolean; readonly callbackError?: string | null }
  | { readonly step: 'DONE'; readonly accountId: string; readonly accountEmail: string | null }
  | { readonly step: 'FAILED'; readonly message: string | null }
  | { readonly step: 'EXPIRED' };

@Injectable()
export class AccountLoginStore {
  private readonly api = inject(ProviderAccountsApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly _state = signal<LoginState>({ step: 'FORM' });
  readonly state: Signal<LoginState> = this._state.asReadonly();
  private polling?: Subscription;
  private activeLoginId: string | null = null;
  private attempt = 0; // tăng khi huỷ, để bỏ phản hồi về muộn

  constructor() {
    this.destroyRef.onDestroy(() => this.cancelActive(true));
  }

  async start(input: NewLogin): Promise<void> {
    this.stopPolling();
    const attempt = ++this.attempt;
    try {
      const login = await firstValueFrom(this.api.startLogin(input));
      if (attempt !== this.attempt) {
        this.cancelOnServer(login.loginId);
        return;
      }
      this.activeLoginId = login.loginId;
      if (login.status === 'PENDING') {
        this._state.set({ step: 'WAITING', login });
        this.beginPolling(login.loginId);
      } else {
        this.apply(login);
      }
    } catch (error) {
      if (attempt !== this.attempt) return;
      const message = extractErrorMessage(error) ?? 'aiAgent.login.startError';
      this.toast.error(message);
      this._state.set({ step: 'FAILED', message });
    }
  }

  cancel(): void { this.cancelActive(false); }

  async submitCallback(callbackUrl: string): Promise<void> {
    const current = this._state();
    if (current.step !== 'WAITING' || current.submitting) return;
    const loginId = current.login.loginId;
    this._state.set({ step: 'WAITING', login: current.login, submitting: true, callbackError: null });
    try {
      const login = await firstValueFrom(this.api.submitCallback(loginId, callbackUrl));
      if (login.status !== 'PENDING' && this.isWaitingFor(loginId)) this.apply(login);
    } catch (error) {
      if (!this.isWaitingFor(current.login.loginId)) return;
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.stopPolling();
        this.activeLoginId = null;
        this._state.set({ step: 'FAILED', message: extractErrorMessage(error) ?? 'aiAgent.login.notFound' });
      } else {
        const callbackError = extractErrorCode(error) === 'ACCOUNT_07'
          ? 'aiAgent.login.callbackInvalid'
          : extractErrorMessage(error) ?? 'aiAgent.login.callbackError';
        this._state.set({ step: 'WAITING', login: current.login, submitting: false, callbackError });
      }
    }
  }

  async submitCode(loginId: string, loginSecretCode: string): Promise<void> {
    const current = this._state();
    if (current.step !== 'WAITING' || current.login.loginId !== loginId || current.submitting) return;
    this._state.set({ step: 'WAITING', login: current.login, submitting: true, callbackError: null });
    try {
      const login = await firstValueFrom(this.api.submitCode(loginId, loginSecretCode));
      if (!this.isWaitingFor(loginId)) return;
      if (login.status !== 'PENDING') this.apply(login);
      else this._state.set({ step: 'WAITING', login, submitting: false, callbackError: null });
    } catch (error) {
      if (this.isWaitingFor(loginId)) {
        this._state.set({ step: 'WAITING', login: current.login, submitting: false, callbackError: extractErrorMessage(error) ?? 'aiAgent.login.codeError' });
      }
    }
  }

  private beginPolling(loginId: string): void {
    this.polling = timer(3000, 3000).pipe(
      takeWhile(() => this.state().step === 'WAITING'),
      exhaustMap(() => this.api.getLogin(loginId).pipe(catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.stopPolling();
          this._state.set({ step: 'FAILED', message: extractErrorMessage(error) ?? 'aiAgent.login.notFound' });
        }
        return EMPTY;
      }))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (login) => { if (login.status !== 'PENDING') this.apply(login); },
    });
  }

  private apply(login: DeviceLogin): void {
    this.stopPolling();
    this.activeLoginId = null;
    if (login.status === 'COMPLETED' && login.accountId) this._state.set({ step: 'DONE', accountId: login.accountId, accountEmail: login.accountEmail ?? null });
    else if (login.status === 'EXPIRED') this._state.set({ step: 'EXPIRED' });
    else this._state.set({ step: 'FAILED', message: login.errorMessage });
  }

  private stopPolling(): void { this.polling?.unsubscribe(); this.polling = undefined; }

  private isWaitingFor(loginId: string): boolean {
    const current = this._state();
    return current.step === 'WAITING' && current.login.loginId === loginId;
  }

  private cancelActive(destroyed: boolean): void {
    const loginId = this.activeLoginId;
    this.attempt++;
    this.activeLoginId = null;
    this.stopPolling();
    if (!destroyed) this._state.set({ step: 'FORM' });
    if (loginId) this.cancelOnServer(loginId);
  }

  private cancelOnServer(loginId: string): void {
    this.api.cancelLogin(loginId).subscribe({ error: () => undefined });
  }
}

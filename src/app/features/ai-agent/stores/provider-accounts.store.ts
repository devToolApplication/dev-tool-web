import { Injectable, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import type { AccountChanges, NewApiKeyAccount, ProviderAccount } from '../models/provider-account.model';

@Injectable()
export class ProviderAccountsStore {
  private readonly api = inject(ProviderAccountsApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly _accounts = signal<readonly ProviderAccount[]>([]);
  readonly accounts: Signal<readonly ProviderAccount[]> = this._accounts.asReadonly();
  private readonly _loading = signal(false);
  readonly loading: Signal<boolean> = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error: Signal<string | null> = this._error.asReadonly();
  private readonly _busyId = signal<string | null>(null);
  readonly busyId: Signal<string | null> = this._busyId.asReadonly();

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.api.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (accounts) => { this._accounts.set(accounts); this._loading.set(false); },
      error: (error: unknown) => {
        const message = this.errorMessage(error) ?? 'aiAgent.providerAccounts.loadError';
        this._error.set(message);
        this.toast.error(message);
        this._loading.set(false);
      },
    });
  }

  createApiKey(input: NewApiKeyAccount): Promise<boolean> {
    return this.change(null, () => this.api.createApiKey(input));
  }

  update(id: string, changes: AccountChanges): Promise<boolean> {
    return this.change(id, () => this.api.update(id, changes));
  }

  remove(id: string): Promise<boolean> {
    return this.change(id, () => this.api.remove(id));
  }

  private async change(id: string | null, operation: () => import('rxjs').Observable<unknown>): Promise<boolean> {
    this._busyId.set(id ?? 'create');
    try {
      await firstValueFrom(operation());
      this.load();
      return true;
    } catch (error) {
      this.toast.error(this.errorMessage(error) ?? 'aiAgent.providerAccounts.saveError');
      return false;
    } finally {
      this._busyId.set(null);
    }
  }

  private errorMessage(error: unknown): string | null {
    if (error && typeof error === 'object') {
      const response = error as { error?: { errorMessage?: unknown }; errorMessage?: unknown };
      if (typeof response.error?.errorMessage === 'string') return response.error.errorMessage;
      if (typeof response.errorMessage === 'string') return response.errorMessage;
    }
    return extractErrorMessage(error);
  }
}

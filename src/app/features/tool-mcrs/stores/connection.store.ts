import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { TokenClientsApiService } from '../api/token-clients-api.service';
import type { TokenClient, TokenClientConfig, TokenInfo } from '../models/token-client.model';
import type { TokenError } from '../models/token-error.model';

interface ConnectionState {
  readonly clients: readonly TokenClient[];
  readonly clientsLoading: boolean;
  readonly clientsError: string | null;
  readonly config: TokenClientConfig | null;
  readonly configLoading: boolean;
  readonly configError: string | null;
  readonly errors: readonly TokenError[];
  readonly errorsLoading: boolean;
  readonly errorsError: string | null;
  readonly now: number;
}

const INITIAL_CONNECTION_STATE: ConnectionState = {
  clients: [],
  clientsLoading: true,
  clientsError: null,
  config: null,
  configLoading: true,
  configError: null,
  errors: [],
  errorsLoading: true,
  errorsError: null,
  now: Date.now(),
};

@Injectable()
export class ConnectionStore {
  private readonly api = inject(TokenClientsApiService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = signal<ConnectionState>(INITIAL_CONNECTION_STATE);

  readonly clients = computed(() => this.state().clients);
  readonly clientsLoading = computed(() => this.state().clientsLoading);
  readonly clientsError = computed(() => this.state().clientsError);
  readonly config = computed(() => this.state().config);
  readonly configLoading = computed(() => this.state().configLoading);
  readonly configError = computed(() => this.state().configError);
  readonly errors = computed(() => this.state().errors);
  readonly errorsLoading = computed(() => this.state().errorsLoading);
  readonly errorsError = computed(() => this.state().errorsError);
  readonly now = computed(() => this.state().now);

  constructor() {
    interval(1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.state.update((current) => ({ ...current, now: Date.now() })));
  }

  loadAll(): void {
    this.loadClients();
    this.loadConfig();
    this.loadRecentErrors();
  }

  loadClients(): void {
    this.patch({ clientsLoading: true, clientsError: null });
    this.api
      .getClients()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (clients) => this.patch({ clients, clientsLoading: false }),
        error: (error: unknown) =>
          this.patch({ clientsLoading: false, clientsError: this.errorMessage(error) }),
      });
  }

  loadConfig(): void {
    this.patch({ configLoading: true, configError: null });
    this.api
      .getConfig()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (config) => this.patch({ config, configLoading: false }),
        error: (error: unknown) =>
          this.patch({ configLoading: false, configError: this.errorMessage(error) }),
      });
  }

  loadRecentErrors(): void {
    this.patch({ errorsLoading: true, errorsError: null });
    this.api
      .getRecentErrors()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (errors) => this.patch({ errors, errorsLoading: false }),
        error: (error: unknown) =>
          this.patch({ errorsLoading: false, errorsError: this.errorMessage(error) }),
      });
  }

  recordTokenSuccess(token: TokenInfo): void {
    this.state.update((current) => ({
      ...current,
      clients: current.clients.map((client) =>
        client.clientId === token.clientId
          ? {
              ...client,
              status: 'OK',
              expiresAt: token.expiresAt ?? client.expiresAt,
              lastSuccessAt: token.issuedAt ?? client.lastSuccessAt,
            }
          : client,
      ),
    }));
  }

  private errorMessage(error: unknown): string {
    return extractErrorMessage(error) ?? this.i18n.t('toolMcrs.connection.common.requestFailed');
  }

  private patch(partial: Partial<ConnectionState>): void {
    this.state.update((current) => ({ ...current, ...partial }));
  }
}

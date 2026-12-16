import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PermissionService } from '@core/auth/permission.service';
import { DocumentVisibilityService } from '@core/browser/document-visibility.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ClipboardService } from '@core/integrations/clipboard/clipboard.service';
import { ToastService } from '@core/notifications/toast.service';
import { TokenClientsApiService } from '../api/token-clients-api.service';
import type {
  RevealedToken,
  TokenAction,
  TokenClientBusyAction,
  TokenInfo,
} from '../models/token-client.model';
import type { TokenClientId } from '../models/token-client-status';
import { ConnectionStore } from './connection.store';

const TOKEN_REVEAL_DURATION_MS = 30_000;

interface TokenSessionState {
  readonly tokens: Partial<Record<TokenClientId, RevealedToken>>;
  readonly busy: Partial<Record<TokenClientId, TokenClientBusyAction>>;
  readonly errors: Partial<Record<TokenClientId, string | null>>;
}

const INITIAL_TOKEN_SESSION_STATE: TokenSessionState = {
  tokens: {},
  busy: {},
  errors: {},
};

@Injectable()
export class TokenSessionStore {
  private readonly api = inject(TokenClientsApiService);
  private readonly connections = inject(ConnectionStore);
  private readonly permissions = inject(PermissionService);
  private readonly clipboard = inject(ClipboardService);
  private readonly visibility = inject(DocumentVisibilityService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = signal<TokenSessionState>(INITIAL_TOKEN_SESSION_STATE);
  private readonly hideTimers = new Map<TokenClientId, ReturnType<typeof setTimeout>>();
  private hiddenAt: number | null = null;

  readonly tokens = computed(() => this.state().tokens);
  readonly busy = computed(() => this.state().busy);
  readonly errors = computed(() => this.state().errors);

  constructor() {
    this.visibility.isVisible$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isVisible) => this.onVisibilityChange(isVisible));
    this.destroyRef.onDestroy(() => this.clearAllTokens());
  }

  revealToken(clientId: TokenClientId): void {
    if (!this.canReadToken()) {
      return;
    }
    const current = this.state().tokens[clientId];
    if (current && !this.isExpired(current)) {
      this.keepTokenVisible(clientId, current);
      return;
    }
    if (current) {
      this.clearToken(clientId);
    }

    this.beginAction(clientId, 'reveal');
    this.api
      .getToken(clientId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (token) => this.storeRevealedToken(token),
        error: (error: unknown) => this.failAction(clientId, error),
      });
  }

  hideToken(clientId: TokenClientId): void {
    this.clearToken(clientId);
  }

  copyToken(clientId: TokenClientId): void {
    if (!this.canReadToken()) {
      return;
    }
    const current = this.state().tokens[clientId];
    if (current && !this.isExpired(current)) {
      this.beginAction(clientId, 'copy');
      this.copyValue(clientId, current.value);
      return;
    }
    if (current) {
      this.clearToken(clientId);
    }

    this.beginAction(clientId, 'copy');
    this.api
      .getToken(clientId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (token) => this.copyValue(clientId, token.accessToken),
        error: (error: unknown) => this.failAction(clientId, error),
      });
  }

  refreshToken(clientId: TokenClientId): void {
    if (!this.canReadToken()) {
      return;
    }
    this.beginAction(clientId, 'refresh');
    this.api
      .refreshToken(clientId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (token) => this.storeRevealedToken(token),
        error: (error: unknown) => this.failAction(clientId, error),
      });
  }

  private storeRevealedToken(token: TokenInfo): void {
    if (token.expiresAt && token.expiresAt.getTime() <= Date.now()) {
      this.clearToken(token.clientId);
      this.setError(token.clientId, this.i18n.t('toolMcrs.connection.token.expired'));
      this.setBusy(token.clientId, null);
      return;
    }

    const revealed: RevealedToken = {
      value: token.accessToken,
      expiresAt: token.expiresAt,
      revealedUntil: Date.now() + TOKEN_REVEAL_DURATION_MS,
    };
    this.state.update((current) => ({
      ...current,
      tokens: { ...current.tokens, [token.clientId]: revealed },
      errors: { ...current.errors, [token.clientId]: null },
    }));
    this.setBusy(token.clientId, null);
    this.scheduleTokenClear(token.clientId, token.expiresAt);
    this.connections.recordTokenSuccess(token);
  }

  private keepTokenVisible(clientId: TokenClientId, token: RevealedToken): void {
    const revealed = { ...token, revealedUntil: Date.now() + TOKEN_REVEAL_DURATION_MS };
    this.state.update((current) => ({
      ...current,
      tokens: { ...current.tokens, [clientId]: revealed },
      errors: { ...current.errors, [clientId]: null },
    }));
    this.scheduleTokenClear(clientId, token.expiresAt);
  }

  private copyValue(clientId: TokenClientId, value: string): void {
    const copied = this.clipboard.copyText(value);
    this.setBusy(clientId, null);
    if (!copied) {
      this.setError(clientId, this.i18n.t('toolMcrs.connection.token.copyFailed'));
      return;
    }
    this.setError(clientId, null);
    this.toast.success('toolMcrs.connection.token.copied');
  }

  private beginAction(clientId: TokenClientId, action: TokenAction): void {
    this.state.update((current) => ({
      ...current,
      busy: { ...current.busy, [clientId]: action },
      errors: { ...current.errors, [clientId]: null },
    }));
  }

  private failAction(clientId: TokenClientId, error: unknown): void {
    this.setError(
      clientId,
      extractErrorMessage(error) ?? this.i18n.t('toolMcrs.connection.common.requestFailed'),
    );
    this.setBusy(clientId, null);
  }

  private setBusy(clientId: TokenClientId, action: TokenClientBusyAction): void {
    this.state.update((current) => ({
      ...current,
      busy: { ...current.busy, [clientId]: action },
    }));
  }

  private setError(clientId: TokenClientId, error: string | null): void {
    this.state.update((current) => ({
      ...current,
      errors: { ...current.errors, [clientId]: error },
    }));
  }

  private scheduleTokenClear(clientId: TokenClientId, expiresAt: Date | null): void {
    this.clearHideTimer(clientId);
    const untilExpiry = expiresAt ? Math.max(0, expiresAt.getTime() - Date.now()) : Infinity;
    const delay = Math.min(TOKEN_REVEAL_DURATION_MS, untilExpiry);
    this.hideTimers.set(clientId, setTimeout(() => this.clearToken(clientId), delay));
  }

  private clearToken(clientId: TokenClientId): void {
    this.clearHideTimer(clientId);
    this.state.update((current) => {
      const tokens = { ...current.tokens };
      delete tokens[clientId];
      return { ...current, tokens };
    });
  }

  private clearAllTokens(): void {
    for (const clientId of this.hideTimers.keys()) {
      this.clearHideTimer(clientId);
    }
    this.state.update((current) => ({ ...current, tokens: {} }));
  }

  private clearHideTimer(clientId: TokenClientId): void {
    const timer = this.hideTimers.get(clientId);
    if (timer) {
      clearTimeout(timer);
      this.hideTimers.delete(clientId);
    }
  }

  private isExpired(token: RevealedToken): boolean {
    return token.expiresAt !== null && token.expiresAt.getTime() <= Date.now();
  }

  private onVisibilityChange(isVisible: boolean): void {
    if (!isVisible) {
      this.hiddenAt = Date.now();
      return;
    }
    if (this.hiddenAt !== null && Date.now() - this.hiddenAt >= TOKEN_REVEAL_DURATION_MS) {
      this.clearAllTokens();
    }
    this.hiddenAt = null;
  }

  private canReadToken(): boolean {
    return this.permissions.has('TOOL_TOKEN_READ');
  }
}

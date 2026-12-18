import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ClipboardService } from '@core/integrations/clipboard/clipboard.service';
import { ToastService } from '@core/notifications/toast.service';
import { CredentialsApiService } from '../api/credentials-api.service';

export const SECRET_REVEAL_MS = 30_000;

export type SecretKind = 'password' | 'note' | 'totp';

interface TotpState {
  readonly code: string;
  readonly period: number;
  readonly expiresAt: number;
}

/**
 * Giá trị bí mật của MỘT tài khoản đang mở. Chỉ giữ trong bộ nhớ, tự ẩn sau 30 giây,
 * xóa khi đóng hoặc khi store bị hủy. Không ghi localStorage/sessionStorage.
 */
@Injectable()
export class CredentialSecretsStore {
  private readonly api = inject(CredentialsApiService);
  private readonly clipboard = inject(ClipboardService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly timers = new Map<SecretKind, ReturnType<typeof setTimeout>>();
  private ticker: ReturnType<typeof setInterval> | null = null;
  private credentialId: string | null = null;

  private readonly _password = signal<string | null>(null);
  private readonly _note = signal<string | null>(null);
  private readonly _totp = signal<TotpState | null>(null);
  private readonly _now = signal(Date.now());
  private readonly _busy = signal<SecretKind | null>(null);
  private readonly _error = signal<string | null>(null);

  readonly password = this._password.asReadonly();
  readonly note = this._note.asReadonly();
  readonly totpCode = computed(() => this._totp()?.code ?? null);
  readonly totpSecondsLeft = computed(() => {
    const totp = this._totp();
    return totp ? Math.max(0, Math.ceil((totp.expiresAt - this._now()) / 1000)) : 0;
  });
  readonly totpPeriod = computed(() => this._totp()?.period ?? 30);
  readonly busy = this._busy.asReadonly();
  readonly error = this._error.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.reset(null));
  }

  /** Đổi tài khoản đang xem: xóa sạch giá trị cũ. */
  reset(id: string | null): void {
    this.credentialId = id;
    for (const kind of ['password', 'note', 'totp'] as const) {
      this.hide(kind);
    }
    this._error.set(null);
  }

  hide(kind: SecretKind): void {
    this.clearTimer(kind);
    if (kind === 'password') {
      this._password.set(null);
    } else if (kind === 'note') {
      this._note.set(null);
    } else {
      this._totp.set(null);
      this.stopTicker();
    }
  }

  reveal(kind: SecretKind): void {
    const id = this.credentialId;
    if (!id || this._busy()) {
      return;
    }
    this._busy.set(kind);
    this._error.set(null);
    if (kind === 'password') {
      this.api.getPassword(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.observer(kind, (v) => this._password.set(v)));
    } else if (kind === 'note') {
      this.api.getNote(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.observer(kind, (v) => this._note.set(v)));
    } else {
      this.api.getTotp(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(
        this.observer(kind, (v) => {
          this._now.set(Date.now());
          this._totp.set({ code: v.code, period: v.period, expiresAt: Date.now() + v.secondsRemaining * 1000 });
          this.startTicker();
        }),
      );
    }
  }

  copy(kind: SecretKind): void {
    const value = kind === 'password' ? this._password() : kind === 'note' ? this._note() : this.totpCode();
    if (value === null) {
      return;
    }
    const ok = this.clipboard.copyText(value);
    if (ok) {
      this.toast.success('toolMcrs.credentials.copied');
    } else {
      this._error.set(this.i18n.t('toolMcrs.credentials.copyFailed'));
    }
  }

  private observer<T>(kind: SecretKind, store: (value: T) => void) {
    return {
      next: (value: T) => {
        store(value);
        this._busy.set(null);
        this.scheduleHide(kind);
      },
      error: (error: unknown) => {
        this._error.set(extractErrorMessage(error) ?? this.i18n.t('toolMcrs.credentials.revealFailed'));
        this._busy.set(null);
      },
    };
  }

  /** Mã 2FA tự lấy lại khi hết chu kỳ; password/note tự ẩn sau 30 giây. */
  private scheduleHide(kind: SecretKind): void {
    this.clearTimer(kind);
    const delay =
      kind === 'totp' ? Math.max(0, (this._totp()?.expiresAt ?? Date.now()) - Date.now()) : SECRET_REVEAL_MS;
    this.timers.set(
      kind,
      setTimeout(() => {
        this.hide(kind);
      }, delay),
    );
  }

  private startTicker(): void {
    this.stopTicker();
    this.ticker = setInterval(() => this._now.set(Date.now()), 1000);
  }

  private stopTicker(): void {
    if (this.ticker !== null) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
  }

  private clearTimer(kind: SecretKind): void {
    const timer = this.timers.get(kind);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(kind);
    }
  }
}

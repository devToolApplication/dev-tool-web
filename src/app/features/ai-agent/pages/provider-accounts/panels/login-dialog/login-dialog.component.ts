import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import type { LoginState } from '../../../../stores/account-login.store';
import type { LoginMethod, LoginProvider, NewLogin } from '../../../../models/provider-account.model';
import type { VaultLinkState } from '../../../../stores/vault-link.store';

@Component({ selector: 'aa-login-dialog', standalone: false, templateUrl: './login-dialog.component.html', styleUrl: './login-dialog.component.css' })
export class LoginDialogComponent implements OnChanges, OnDestroy {
  @Input() open = false;
  @Input() state: LoginState = { step: 'FORM' };
  @Input() initialLabel = '';
  @Input() initialProvider: LoginProvider = 'CODEX';
  @Input() vault: VaultLinkState = { step: 'IDLE' };
  @Output() readonly started = new EventEmitter<NewLogin>();
  @Output() readonly callbackSubmitted = new EventEmitter<string>();
  @Output() readonly codeSubmitted = new EventEmitter<{ loginId: string; loginSecretCode: string }>();
  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly vaultSaved = new EventEmitter<{ password: string; totp: string }>();
  @Output() readonly vaultRetried = new EventEmitter<void>();
  label = '';
  maxConcurrent = 3;
  method: LoginMethod = 'CALLBACK';
  callbackUrl = '';
  loginSecretCode = '';
  provider: LoginProvider = 'CODEX';
  vaultPassword = '';
  vaultTotp = '';
  remaining = '05:00';
  private countdown?: ReturnType<typeof setInterval>;
  private previousOpen = false;
  private previousLogin = '';

  ngOnChanges(): void {
    if (this.open && !this.previousOpen) {
      this.label = this.initialLabel;
      this.provider = this.initialProvider;
      this.method = 'CALLBACK';
      this.callbackUrl = '';
      this.loginSecretCode = '';
      this.clearVaultFields();
    }
    if (!this.open) this.clearVaultFields();
    this.previousOpen = this.open;
    if (this.state.step === 'WAITING' && this.previousLogin !== this.state.login.loginId) {
      this.previousLogin = this.state.login.loginId;
      this.callbackUrl = '';
      this.loginSecretCode = '';
      this.updateCountdown();
      this.countdown = setInterval(() => this.updateCountdown(), 1000);
    } else if (this.state.step !== 'WAITING') this.stopCountdown();
  }

  start(): void {
    const label = this.label.trim();
    if (!label || (!this.initialLabel && (!Number.isInteger(this.maxConcurrent) || this.maxConcurrent < 1 || this.maxConcurrent > 50))) return;
    this.started.emit(this.initialLabel
      ? { provider: this.provider, label, method: this.provider === 'CLAUDE' ? 'CODE' : this.method }
      : { provider: this.provider, label, maxConcurrent: this.maxConcurrent, method: this.provider === 'CLAUDE' ? 'CODE' : this.method });
  }

  submitCallback(): void {
    const callbackUrl = this.callbackUrl.trim();
    if (callbackUrl) this.callbackSubmitted.emit(callbackUrl);
  }

  submitCode(): void {
    const loginSecretCode = this.loginSecretCode.trim();
    if (this.state.step === 'WAITING' && loginSecretCode) this.codeSubmitted.emit({ loginId: this.state.login.loginId, loginSecretCode });
  }

  close(): void { this.stopCountdown(); this.clearVaultFields(); this.loginSecretCode = ''; this.closed.emit(); }
  onVaultSaved(secret: { password: string; totp: string }): void { if (secret.password) this.vaultSaved.emit(secret); }
  private clearVaultFields(): void { this.vaultPassword = ''; this.vaultTotp = ''; }
  ngOnDestroy(): void { this.stopCountdown(); }

  private updateCountdown(): void {
    if (this.state.step !== 'WAITING') return;
    const seconds = Math.max(0, Math.ceil((Date.parse(this.state.login.expiresAt) - Date.now()) / 1000));
    this.remaining = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    if (!seconds) this.stopCountdown();
  }
  private stopCountdown(): void { if (this.countdown) clearInterval(this.countdown); this.countdown = undefined; }
}

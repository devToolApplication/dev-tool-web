import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { extractErrorCode } from '@core/http/error-message';
import { ProviderAccountsApiService } from '../api/provider-accounts-api.service';
import { CredentialVaultApiService } from '../api/credential-vault-api.service';
import type { NewVaultEntry, VaultEntry } from '../models/vault-entry.model';
import type { VaultSite } from '../models/vault-match';

export type VaultLinkState = { step: 'IDLE' } | { step: 'CHECKING' }
  | { step: 'FORM'; email: string; saving: boolean; error: string | null; totpError: string | null }
  | { step: 'LINKED'; existed: boolean } | { step: 'FAILED'; message: string; retryable: boolean };

interface LinkTarget {
  readonly accountId: string;
  readonly label: string;
  readonly email: string;
  readonly site: VaultSite;
}

@Injectable()
export class VaultLinkStore {
  private readonly vault = inject(CredentialVaultApiService);
  private readonly accounts = inject(ProviderAccountsApiService);
  private readonly _state = signal<VaultLinkState>({ step: 'IDLE' });
  readonly state: Signal<VaultLinkState> = this._state.asReadonly();
  private target: LinkTarget | null = null;
  private attempt = 0;

  async begin(target: LinkTarget): Promise<void> {
    this.target = target;
    const attempt = ++this.attempt;
    this._state.set({ step: 'CHECKING' });
    try {
      const entry = await firstValueFrom(this.vault.findByLogin(target.email, target.site));
      if (attempt !== this.attempt) return;
      if (entry) await this.link(entry, true, attempt);
      else this._state.set({ step: 'FORM', email: target.email, saving: false, error: null, totpError: null });
    } catch (error) {
      if (attempt === this.attempt) this.fail(error);
    }
  }

  async save(secret: { password: string; totp: string }): Promise<void> {
    const current = this._state();
    const target = this.target;
    if (current.step !== 'FORM' || current.saving || !target) return;
    const attempt = this.attempt;
    this._state.set({ ...current, saving: true, error: null, totpError: null });
    const input: NewVaultEntry = {
      title: target.label, site: target.site, username: target.email,
      password: secret.password, totp: secret.totp,
    };
    try {
      const entry = await firstValueFrom(this.vault.create(input));
      if (attempt === this.attempt) await this.link(entry, false, attempt);
    } catch (error) {
      if (attempt !== this.attempt) return;
      if (this.status(error) === 409) {
        await this.linkExisting(target.email, attempt);
      } else if (extractErrorCode(error) === 'TOOL_11' && secret.totp) {
        this._state.set({ step: 'FORM', email: target.email, saving: false, error: null, totpError: 'aiAgent.vault.totpInvalid' });
      } else {
        this.fail(error);
      }
    }
  }

  retry(): Promise<void> {
    const current = this._state();
    const target = this.target;
    if (current.step !== 'FAILED' || !current.retryable || !target) return Promise.resolve();
    return this.begin(target);
  }

  reset(): void {
    this.attempt++;
    this.target = null;
    this._state.set({ step: 'IDLE' });
  }

  private async linkExisting(email: string, attempt: number): Promise<void> {
    try {
      const target = this.target;
      if (!target || attempt !== this.attempt) return;
      const entry = await firstValueFrom(this.vault.findByLogin(email, target.site));
      if (attempt !== this.attempt) return;
      if (entry) await this.link(entry, true, attempt);
      else this.showForm('aiAgent.vault.error');
    } catch (error) {
      if (attempt === this.attempt) this.fail(error);
    }
  }

  private async link(entry: VaultEntry, existed: boolean, attempt: number): Promise<void> {
    const target = this.target;
    if (!target || attempt !== this.attempt) return;
    try {
      await firstValueFrom(this.accounts.update(target.accountId, { credentialId: entry.id }));
      if (attempt === this.attempt) this._state.set({ step: 'LINKED', existed });
    } catch {
      if (attempt !== this.attempt) return;
      if (existed) this._state.set({ step: 'FAILED', message: 'aiAgent.vault.error', retryable: true });
      else this.showForm('aiAgent.vault.error');
    }
  }

  private showForm(error: string | null): void {
    if (this.target) this._state.set({ step: 'FORM', email: this.target.email, saving: false, error, totpError: null });
  }

  private fail(error: unknown): void {
    const forbidden = this.status(error) === 403;
    this._state.set({
      step: 'FAILED',
      message: forbidden ? 'aiAgent.vault.noPermission' : 'aiAgent.vault.error',
      retryable: !forbidden,
    });
  }

  private status(error: unknown): number | null {
    return error instanceof HttpErrorResponse ? error.status : null;
  }
}

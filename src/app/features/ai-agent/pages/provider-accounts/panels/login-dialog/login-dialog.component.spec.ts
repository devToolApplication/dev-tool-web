import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { I18nService } from '@core/i18n/i18n.service';
import type { DeviceLogin } from '../../../../models/provider-account.model';
import { LoginDialogComponent } from './login-dialog.component';

const pending: DeviceLogin = {
  loginId: 'login-1', status: 'PENDING', method: 'DEVICE', authUrl: null, accountEmail: null,
  verificationUrl: 'https://auth.example/activate', userCode: 'ABCD-EFGH',
  expiresAt: '2026-12-26T12:05:00.000Z', accountId: null, errorMessage: null,
};

describe('LoginDialogComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T12:00:00.000Z'));
    TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key, language: () => 'en' } }],
    });
  });
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });

  it('shows the code, link and countdown while waiting', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'WAITING', login: pending });
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement | null;
    expect(link?.href).toBe(pending.verificationUrl);
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toContain('noopener');
    expect(fixture.nativeElement.textContent).toContain(pending.userCode);
    expect(fixture.nativeElement.textContent).toContain('05:00');
  });

  it('callback waiting shows the sign-in link, the paste box and the notice', () => {
    const callbackLogin: DeviceLogin = { ...pending, method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', verificationUrl: null, userCode: null };
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'WAITING', login: callbackLogin });
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement | null;
    expect(link?.href).toBe(callbackLogin.authUrl);
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toContain('noopener');
    expect(fixture.nativeElement.querySelector('input[name="callbackUrl"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('aiAgent.login.callbackNotice');
  });

  it('emits the trimmed pasted link and ignores an empty one', async () => {
    const callbackLogin: DeviceLogin = { ...pending, method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', verificationUrl: null, userCode: null };
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'WAITING', login: callbackLogin });
    fixture.detectChanges();
    const submitted = vi.fn();
    fixture.componentInstance.callbackSubmitted.subscribe(submitted);
    const field = fixture.nativeElement.querySelector('input[name="callbackUrl"]') as HTMLInputElement;
    expect(field).not.toBeNull();
    field.value = '   https://127.0.0.1:1455/auth/callback?code=secret&state=state   ';
    field.dispatchEvent(new Event('input'));
    await Promise.resolve();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-finish"] button')?.click();
    expect(submitted).toHaveBeenCalledWith('https://127.0.0.1:1455/auth/callback?code=secret&state=state');
    submitted.mockClear();
    field.value = '   ';
    field.dispatchEvent(new Event('input'));
    await Promise.resolve();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-finish"] button')?.click();
    expect(submitted).not.toHaveBeenCalled();
  });

  it('Claude login hides method choice, forces CODE and submits a trimmed code', async () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-select-button').length).toBe(2);
    fixture.nativeElement.querySelectorAll('app-select-button button')[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('aiAgent.login.method');
    fixture.componentInstance.label = 'Claude work';
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    fixture.componentInstance.start();
    expect(started).toHaveBeenCalledWith({ provider: 'CLAUDE', label: 'Claude work', maxConcurrent: 3, method: 'CODE' });
    fixture.componentRef.setInput('state', { step: 'WAITING', login: { ...pending, method: 'CODE', authUrl: 'https://claude.ai/login' } });
    fixture.detectChanges();
    const submitted = vi.fn();
    fixture.componentInstance.codeSubmitted.subscribe(submitted);
    fixture.componentInstance.loginSecretCode = '  secret-code  ';
    fixture.componentInstance.submitCode();
    expect(submitted).toHaveBeenCalledWith({ loginId: 'login-1', loginSecretCode: 'secret-code' });
  });

  it('AGY login hides method choice and starts with code login', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    fixture.nativeElement.querySelectorAll('app-select-button button')[2].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('aiAgent.login.method');
    fixture.componentInstance.label = 'AGY work';
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    fixture.componentInstance.start();
    expect(started).toHaveBeenCalledWith({ provider: 'AGY', label: 'AGY work', maxConcurrent: 3, method: 'CODE' });
  });

  it('AGY waiting state shows the pasted code field', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('initialProvider', 'AGY');
    fixture.componentRef.setInput('state', { step: 'WAITING', login: { ...pending, method: 'CODE' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[name="loginSecretCode"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('input[name="callbackUrl"]')).toBeNull();
  });

  it('clears the Claude code on a new login attempt', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('initialProvider', 'CLAUDE');
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    fixture.componentInstance.loginSecretCode = 'old-secret';
    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.loginSecretCode).toBe('');
  });

  it('emits closed from every step', () => {
    for (const state of [
      { step: 'FORM' as const }, { step: 'WAITING' as const, login: pending },
      { step: 'DONE' as const, accountId: 'acct-1', accountEmail: 'user@example.com' },
      { step: 'FAILED' as const, message: 'Login failed' }, { step: 'EXPIRED' as const },
    ]) {
      const fixture = TestBed.createComponent(LoginDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('state', state);
      fixture.detectChanges();
      const closed = vi.fn();
      fixture.componentInstance.closed.subscribe(closed);
      (fixture.debugElement.query(By.css('button[aria-label="Close"]'))?.nativeElement as HTMLButtonElement | undefined)?.click();
      expect(closed).toHaveBeenCalledOnce();
    }
  });

  it('emits a trimmed label and maxConcurrent, default 3', async () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    const label = fixture.nativeElement.querySelector('input[name="label"]') as HTMLInputElement;
    expect(label).not.toBeNull();
    if (!label) return;
    label.value = '  Work account  ';
    label.dispatchEvent(new Event('input'));
    await Promise.resolve();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-start"] button')?.click();
    expect(started).toHaveBeenCalledWith({ provider: 'CODEX', label: 'Work account', maxConcurrent: 3, method: 'CALLBACK' });
  });

  it('does not submit an empty label', async () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    const label = fixture.nativeElement.querySelector('input[name="label"]') as HTMLInputElement;
    expect(label).not.toBeNull();
    if (!label) return;
    label.value = '   ';
    label.dispatchEvent(new Event('input'));
    await Promise.resolve();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-start"] button')?.click();
    expect(started).not.toHaveBeenCalled();
  });

  it('re-login submits the initial label without maxConcurrent', async () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('initialLabel', 'Work');
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    expect((fixture.nativeElement.querySelector('input[type="text"]') as HTMLInputElement | null)?.value).toBe('Work');
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-start"] button')?.click();
    expect(started).toHaveBeenCalledWith({ provider: 'CODEX', label: 'Work', method: 'CALLBACK' });
  });

  it('sends DEVICE when chosen', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const label = fixture.nativeElement.querySelector('input[name="label"]') as HTMLInputElement;
    label.value = 'Work';
    label.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const device = Array.from(fixture.nativeElement.querySelectorAll('app-select-button button') as NodeListOf<HTMLButtonElement>).find((button) => button.textContent?.includes('aiAgent.login.methodDevice'));
    device?.click();
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-start"] button')?.click();
    expect(started).toHaveBeenCalledWith({ provider: 'CODEX', label: 'Work', maxConcurrent: 3, method: 'DEVICE' });
  });

  it('shows the callback error and keeps the paste box', () => {
    const callbackLogin: DeviceLogin = { ...pending, method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', verificationUrl: null, userCode: null };
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'WAITING', login: callbackLogin, callbackError: 'aiAgent.login.callbackInvalid' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[name="callbackUrl"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('aiAgent.login.callbackInvalid');
  });

  it('clears the callback link for a new login and keeps it for the same waiting login', async () => {
    const firstLogin: DeviceLogin = { ...pending, method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', verificationUrl: null, userCode: null };
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'WAITING', login: firstLogin, callbackError: 'aiAgent.login.callbackInvalid' });
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('input[name="callbackUrl"]') as HTMLInputElement;
    field.value = 'https://127.0.0.1/auth/callback?code=used';
    field.dispatchEvent(new Event('input'));
    await Promise.resolve();
    fixture.componentRef.setInput('state', { step: 'WAITING', login: firstLogin, callbackError: 'aiAgent.login.callbackInvalid' });
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[name="callbackUrl"]') as HTMLInputElement).value).toBe('https://127.0.0.1/auth/callback?code=used');
    const nextLogin: DeviceLogin = { ...firstLogin, loginId: 'login-2' };
    fixture.componentRef.setInput('state', { step: 'WAITING', login: nextLogin });
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[name="callbackUrl"]') as HTMLInputElement).value).toBe('');
  });

  it('clears the callback link when retrying after a failed or expired login', async () => {
    for (const state of [{ step: 'FAILED' as const, message: 'Login failed' }, { step: 'EXPIRED' as const }]) {
      const callbackLogin: DeviceLogin = { ...pending, method: 'CALLBACK', authUrl: 'https://auth.example/sign-in', verificationUrl: null, userCode: null };
      const fixture = TestBed.createComponent(LoginDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('state', { step: 'WAITING', login: callbackLogin });
      fixture.detectChanges();
      const field = fixture.nativeElement.querySelector('input[name="callbackUrl"]') as HTMLInputElement;
      field.value = 'https://127.0.0.1/auth/callback?code=used';
      field.dispatchEvent(new Event('input'));
      await Promise.resolve();
      fixture.componentRef.setInput('state', state);
      fixture.detectChanges();
      fixture.nativeElement.querySelector('app-button[data-testid="aa-login-retry"] button')?.click();
      fixture.componentRef.setInput('state', { step: 'WAITING', login: { ...callbackLogin, loginId: `${callbackLogin.loginId}-${state.step}` } });
      fixture.detectChanges();
      expect((fixture.nativeElement.querySelector('input[name="callbackUrl"]') as HTMLInputElement).value).toBe('');
    }
  });

  it('resets the method to CALLBACK whenever the dialog opens but preserves it on retry', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    fixture.nativeElement.querySelectorAll('app-select-button')[1].querySelectorAll('button')[1].click();
    expect(fixture.componentInstance.method).toBe('DEVICE');
    fixture.componentRef.setInput('state', { step: 'EXPIRED' });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-retry"] button')?.click();
    expect(fixture.componentInstance.method).toBe('DEVICE');
    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.method).toBe('CALLBACK');
  });

  it('requires maxConcurrent between 1 and 100', async () => {
    for (const maxConcurrent of [0, 101]) {
      const fixture = TestBed.createComponent(LoginDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();
      const started = vi.fn();
      fixture.componentInstance.started.subscribe(started);
      const label = fixture.nativeElement.querySelector('input[name="label"]') as HTMLInputElement | null;
      const max = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement | null;
      expect(label).not.toBeNull();
      expect(max).not.toBeNull();
      if (!label || !max) return;
      label.value = 'Work';
      label.dispatchEvent(new Event('input'));
      max.value = String(maxConcurrent);
      max.dispatchEvent(new Event('input'));
      await Promise.resolve();
      fixture.detectChanges();
      fixture.nativeElement.querySelector('app-button[data-testid="aa-login-start"] button')?.click();
      expect(started).not.toHaveBeenCalled();
    }
  });

  it('accepts 100 concurrent tasks', async () => {
    for (const maxConcurrent of [100]) {
      const fixture = TestBed.createComponent(LoginDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();
      const started = vi.fn();
      fixture.componentInstance.started.subscribe(started);
      const label = fixture.nativeElement.querySelector('input[name="label"]') as HTMLInputElement | null;
      const max = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement | null;
      expect(label).not.toBeNull();
      expect(max).not.toBeNull();
      if (!label || !max) return;
      label.value = 'Work';
      label.dispatchEvent(new Event('input'));
      max.value = String(maxConcurrent);
      max.dispatchEvent(new Event('input'));
      await Promise.resolve();
      fixture.detectChanges();
      fixture.nativeElement.querySelector('app-button[data-testid="aa-login-start"] button')?.click();
      expect(started).toHaveBeenCalled();
    }
  });

  it('shows retry for failed and expired login states', () => {
    for (const state of [{ step: 'FAILED', message: 'Approval failed' }, { step: 'EXPIRED' }]) {
      const fixture = TestBed.createComponent(LoginDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('state', state);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="aa-login-retry"]')).not.toBeNull();
    }
  });

  it('DONE with FORM asks for the password and cannot save it empty', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
    fixture.componentRef.setInput('vault', { step: 'FORM', email: 'user@example.com', saving: false, error: null, totpError: null });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="aa-vault-fields"]')).not.toBeNull();
    const save = fixture.nativeElement.querySelector('app-button[data-testid="aa-vault-save"] button') as HTMLButtonElement | null;
    expect(save?.disabled).toBe(true);
  });

  it('emits the password and 2FA key', async () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
    fixture.componentRef.setInput('vault', { step: 'FORM', email: 'user@example.com', saving: false, error: null, totpError: null });
    fixture.detectChanges();
    const saved = vi.fn();
    (fixture.componentInstance as unknown as { vaultSaved: { subscribe(listener: typeof saved): void } }).vaultSaved.subscribe(saved);
    const fields = fixture.nativeElement.querySelectorAll('app-password input') as NodeListOf<HTMLInputElement>;
    fields[0].value = 'secret';
    fields[0].dispatchEvent(new Event('input'));
    fields[1].value = 'two-factor-key';
    fields[1].dispatchEvent(new Event('input'));
    await Promise.resolve();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-vault-save"] button')?.click();
    expect(saved).toHaveBeenCalledWith({ password: 'secret', totp: 'two-factor-key' });
  });

  it('clears both fields when closed and reopened', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
    fixture.componentRef.setInput('vault', { step: 'FORM', email: 'user@example.com', saving: false, error: null, totpError: null });
    fixture.detectChanges();
    const fields = fixture.nativeElement.querySelectorAll('app-password input') as NodeListOf<HTMLInputElement>;
    fields[0].value = 'secret';
    fields[0].dispatchEvent(new Event('input'));
    fields[1].value = 'two-factor-key';
    fields[1].dispatchEvent(new Event('input'));
    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.vaultPassword).toBe('');
    expect(fixture.componentInstance.vaultTotp).toBe('');
  });

  it('a failed vault step keeps the success message and offers retry', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'DONE', accountId: 'acct-1', accountEmail: 'user@example.com' });
    fixture.componentRef.setInput('vault', { step: 'FAILED', message: 'aiAgent.vault.error', retryable: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('aiAgent.login.completed');
    expect(fixture.nativeElement.querySelector('[data-testid="aa-vault-retry"]')).not.toBeNull();
  });

  it('retry sends what the user typed', () => {
    const fixture = TestBed.createComponent(LoginDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('state', { step: 'EXPIRED' });
    fixture.detectChanges();
    fixture.componentInstance.label = 'Work';
    fixture.componentInstance.maxConcurrent = 5;
    const started = vi.fn();
    fixture.componentInstance.started.subscribe(started);
    fixture.nativeElement.querySelector('app-button[data-testid="aa-login-retry"] button')?.click();
    expect(started).toHaveBeenCalledWith({ provider: 'CODEX', label: 'Work', maxConcurrent: 5, method: 'CALLBACK' });
  });
});

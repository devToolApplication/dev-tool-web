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
    expect(started).toHaveBeenCalledWith({ label: 'Work account', maxConcurrent: 3 });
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
    expect(started).toHaveBeenCalledWith({ label: 'Work' });
  });

  it('requires maxConcurrent between 1 and 50', async () => {
    for (const maxConcurrent of [0, 51]) {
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

  it('shows retry for failed and expired login states', () => {
    for (const state of [{ step: 'FAILED', message: 'Approval failed' }, { step: 'EXPIRED' }]) {
      const fixture = TestBed.createComponent(LoginDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('state', state);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="aa-login-retry"]')).not.toBeNull();
    }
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
    expect(started).toHaveBeenCalledWith({ label: 'Work', maxConcurrent: 5 });
  });
});

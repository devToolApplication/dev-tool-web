import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { I18nService } from '@core/i18n/i18n.service';
import { formatDateTime } from '@shared/utils/date-time';
import type { ProviderAccount } from '../../../../models/provider-account.model';
import { AccountDrawerComponent } from './account-drawer.component';

const account: ProviderAccount = {
  id: 'acct-1', provider: 'CODEX', authType: 'LOGIN', label: 'Work', status: 'ACTIVE',
  credentialId: null,
  maxConcurrent: 3, running: 0, cooldownUntil: null, plan: null,
  windows: [{ usedPercent: 40, windowMinutes: 300, resetsAt: '2026-12-26T12:00:00.000Z' }],
  quotaReadAt: '2026-12-26T10:00:00.000Z', lastUsedAt: null,
  createdAt: '2026-12-25T10:00:00.000Z', updatedAt: '2026-12-25T10:00:00.000Z',
};

describe('AccountDrawerComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [SharedModule],
    providers: [{ provide: I18nService, useValue: { t: (key: string) => key, language: () => 'en' } }],
  }));

  it('emits only the changed fields', async () => {
    const fixture = TestBed.createComponent(AccountDrawerComponent);
    fixture.componentRef.setInput('account', account);
    fixture.detectChanges();
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    const label = document.body.querySelector('input[name="label"]') as HTMLInputElement;
    expect(label).not.toBeNull();
    if (!label) return;
    label.value = 'Work account';
    label.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    (document.body.querySelector('app-button[data-testid="aa-account-save"] button') as HTMLButtonElement | null)?.click();
    expect(saved).toHaveBeenCalledWith({ label: 'Work account' });
  });

  it('shows quota windows with their reset times', () => {
    const fixture = TestBed.createComponent(AccountDrawerComponent);
    fixture.componentRef.setInput('account', account);
    fixture.detectChanges();
    const text = document.body.textContent as string;
    expect(text).toContain('40%');
    expect(text).toContain(formatDateTime(new Date('2026-12-26T12:00:00.000Z')));
  });

  it('re-login is hidden for api key accounts', () => {
    const loginFixture = TestBed.createComponent(AccountDrawerComponent);
    loginFixture.componentRef.setInput('account', account);
    loginFixture.detectChanges();
    expect(document.body.querySelector('app-button[data-testid="aa-account-relogin"]')).not.toBeNull();
    loginFixture.destroy();
    const apiKeyFixture = TestBed.createComponent(AccountDrawerComponent);
    apiKeyFixture.componentRef.setInput('account', { ...account, authType: 'API_KEY' });
    apiKeyFixture.detectChanges();
    expect(document.body.querySelector('app-button[data-testid="aa-account-relogin"]')).toBeNull();
  });

  it('keeps what the user typed while saving', () => {
    const fixture = TestBed.createComponent(AccountDrawerComponent);
    fixture.componentRef.setInput('account', account);
    fixture.detectChanges();
    fixture.componentInstance.label = 'New name';
    fixture.componentRef.setInput('saving', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.label).toBe('New name');
  });

  it('names a quota window instead of printing raw minutes', () => {
    const fixture = TestBed.createComponent(AccountDrawerComponent);
    fixture.componentRef.setInput('account', account);
    fixture.detectChanges();
    const text = document.body.textContent as string;
    expect(text).toContain('aiAgent.table.fiveHour');
    expect(text).not.toContain('300 min');
  });
});

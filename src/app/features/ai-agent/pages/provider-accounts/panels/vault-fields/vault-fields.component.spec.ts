import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { I18nService } from '@core/i18n/i18n.service';
import { VaultFieldsComponent } from './vault-fields.component';

describe('VaultFieldsComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [SharedModule],
    providers: [{ provide: I18nService, useValue: { t: (key: string) => key, language: () => 'en' } }],
  }));

  it('shows email as read only', () => {
    const fixture = TestBed.createComponent(VaultFieldsComponent);
    fixture.componentRef.setInput('email', 'user@example.com');
    fixture.detectChanges();
    const email = fixture.nativeElement.querySelector('app-input-text input') as HTMLInputElement;
    expect(email.value).toBe('user@example.com');
    expect(email.readOnly).toBe(true);
  });

  it('typing updates password and totp', () => {
    const fixture = TestBed.createComponent(VaultFieldsComponent);
    fixture.componentRef.setInput('email', 'user@example.com');
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll('app-password input') as NodeListOf<HTMLInputElement>;
    inputs[0].value = 'secret';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = 'key';
    inputs[1].dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.password()).toBe('secret');
    expect(fixture.componentInstance.totp()).toBe('key');
  });

  it('shows totpError on the 2FA field', () => {
    const fixture = TestBed.createComponent(VaultFieldsComponent);
    fixture.componentRef.setInput('email', 'user@example.com');
    fixture.componentRef.setInput('totpError', 'aiAgent.vault.totpInvalid');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('aiAgent.vault.totpInvalid');
  });
});

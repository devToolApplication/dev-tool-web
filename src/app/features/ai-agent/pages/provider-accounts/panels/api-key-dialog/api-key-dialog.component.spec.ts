import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';
import { SharedModule } from '@shared/shared.module';
import { I18nService } from '@core/i18n/i18n.service';
import { Password } from '@shared/ui/primitives/password/password';
import { ApiKeyDialogComponent } from './api-key-dialog.component';

describe('ApiKeyDialogComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [SharedModule],
    providers: [{ provide: I18nService, useValue: { t: (key: string) => key, language: () => 'en' } }],
  }));

  it('clears the key after saving and closing', async () => {
    const fixture = TestBed.createComponent(ApiKeyDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const saved = vi.fn();
    const closed = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.componentInstance.closed.subscribe(closed);
    const label = fixture.nativeElement.querySelector('input[name="label"]') as HTMLInputElement;
    const key = fixture.nativeElement.querySelector('app-password input') as HTMLInputElement;
    const passwordComponent = fixture.debugElement.query(By.directive(Password))?.componentInstance as Password | undefined;
    expect(label).not.toBeNull();
    expect(key).not.toBeNull();
    expect(passwordComponent?.feedback).toBe(false);
    if (!label || !key) return;
    label.value = 'Work';
    label.dispatchEvent(new Event('input'));
    key.value = 'sk-test-provider-key';
    key.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-api-key-save"] button')?.click();
    expect(saved).toHaveBeenCalledWith({ provider: 'CODEX', label: 'Work', apiKey: 'sk-test-provider-key', maxConcurrent: 3 });
    fixture.detectChanges();
    expect(key.value).toBe('');
    key.value = 'sk-test-close-only';
    key.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.nativeElement.querySelector('app-button[data-testid="aa-api-key-close"] button')?.click();
    await fixture.whenStable();
    expect(closed).toHaveBeenCalledOnce();
    fixture.detectChanges();
    expect(key.value).toBe('');
  });

  it('includes the selected provider in the API-key request', () => {
    const fixture = TestBed.createComponent(ApiKeyDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.componentInstance.provider = 'CLAUDE';
    fixture.componentInstance.label = 'Claude work';
    fixture.componentInstance.apiKey = 'sk-ant-test-key';
    fixture.componentInstance.save();
    expect(saved).toHaveBeenCalledWith({ provider: 'CLAUDE', label: 'Claude work', apiKey: 'sk-ant-test-key', maxConcurrent: 3 });
  });

  it('does not offer AGY for API-key accounts', () => {
    const fixture = TestBed.createComponent(ApiKeyDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Antigravity');
  });
});

import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { SecretApiService } from '../../../api/secret-api.service';
import { SecretFormDrawerComponent } from './secret-form-drawer.component';

const secret = {
  id: 'secret-1',
  category: 'GOOGLE_TTS',
  code: 'project-a',
  name: 'Project A',
  enabled: true,
};

describe('SecretFormDrawerComponent', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };
  let component: SecretFormDrawerComponent;
  let fixture: ReturnType<typeof TestBed.createComponent<SecretFormDrawerComponent>>;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      declarations: [SecretFormDrawerComponent],
      providers: [
        { provide: SecretApiService, useValue: api },
        { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
        { provide: ToastService, useValue: toast },
      ],
    }).overrideComponent(SecretFormDrawerComponent, { set: { template: '' } });
    fixture = TestBed.createComponent(SecretFormDrawerComponent);
    fixture.detectChanges();
    component = fixture.componentInstance;
  });

  it('đóng ngăn hoặc đổi secret dựng lại form và bỏ giá trị vừa gõ', () => {
    component['form'].controls.secretValue.setValue('temporary-value');
    component.closed.emit();
    fixture.componentRef.setInput('secret', secret);
    TestBed.flushEffects();
    expect(component['form'].controls.secretValue.value).toBe('');
    component['form'].controls.secretValue.setValue('another-temporary-value');
    fixture.componentRef.setInput('secret', undefined);
    TestBed.flushEffects();
    expect(component['form'].controls.secretValue.value).toBe('');
  });

  it('lỗi 409 hiện lỗi dưới ô Mã', async () => {
    fixture.componentRef.setInput('secret', null);
    TestBed.flushEffects();
    component['form'].controls.name.setValue('Project B');
    component['form'].controls.category.setValue('GOOGLE_TTS');
    component['form'].controls.code.setValue('project-b');
    component['form'].controls.secretValue.setValue('fake-key');
    api.create.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 409, error: { errorMessage: 'Mã đã tồn tại' } })),
    );
    await component['save']();
    expect(component.codeError()).toContain('Mã đã tồn tại');
  });

  it('lưu secret mới gọi API và phát saved', async () => {
    fixture.componentRef.setInput('secret', null);
    TestBed.flushEffects();
    component['form'].controls.name.setValue('Project B');
    component['form'].controls.category.setValue('GOOGLE_TTS');
    component['form'].controls.code.setValue('project-b');
    component['form'].controls.secretValue.setValue('fake-key');
    api.create.mockReturnValueOnce(of(null));
    const saved = vi.fn();
    component.saved.subscribe(saved);
    await component['save']();
    expect(api.create).toHaveBeenCalledOnce();
    expect(saved).toHaveBeenCalledOnce();
  });
});

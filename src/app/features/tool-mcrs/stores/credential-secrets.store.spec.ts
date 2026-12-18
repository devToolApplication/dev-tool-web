import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ClipboardService } from '@core/integrations/clipboard/clipboard.service';
import { ToastService } from '@core/notifications/toast.service';
import { CredentialsApiService } from '../api/credentials-api.service';
import { CredentialSecretsStore, SECRET_REVEAL_MS } from './credential-secrets.store';

describe('CredentialSecretsStore', () => {
  let api: Record<'getPassword' | 'getNote' | 'getTotp', ReturnType<typeof vi.fn>>;
  let clipboard: { copyText: ReturnType<typeof vi.fn> };

  const store = () => TestBed.inject(CredentialSecretsStore);

  beforeEach(() => {
    vi.useFakeTimers();
    api = {
      getPassword: vi.fn(() => of('S3cret!')),
      getNote: vi.fn(() => of('ghi chú')),
      getTotp: vi.fn(() => of({ code: '123456', secondsRemaining: 20, period: 30 })),
    };
    clipboard = { copyText: vi.fn(() => true) };
    TestBed.configureTestingModule({
      providers: [
        CredentialSecretsStore,
        { provide: CredentialsApiService, useValue: api },
        { provide: ClipboardService, useValue: clipboard },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: I18nService, useValue: { t: (k: string) => k } },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('mặc định không giữ giá trị bí mật nào', () => {
    const s = store();
    expect(s.password()).toBeNull();
    expect(s.note()).toBeNull();
    expect(s.totpCode()).toBeNull();
  });

  it('không gọi API khi chưa chọn tài khoản', () => {
    store().reveal('password');
    expect(api.getPassword).not.toHaveBeenCalled();
  });

  it('hiện mật khẩu rồi tự ẩn sau 30 giây', () => {
    const s = store();
    s.reset('a1');
    s.reveal('password');
    expect(api.getPassword).toHaveBeenCalledWith('a1');
    expect(s.password()).toBe('S3cret!');
    vi.advanceTimersByTime(SECRET_REVEAL_MS - 1);
    expect(s.password()).toBe('S3cret!');
    vi.advanceTimersByTime(1);
    expect(s.password()).toBeNull();
  });

  it('mã 2FA đếm ngược và tự ẩn khi hết chu kỳ', () => {
    const s = store();
    s.reset('a1');
    s.reveal('totp');
    expect(s.totpCode()).toBe('123456');
    expect(s.totpSecondsLeft()).toBe(20);
    vi.advanceTimersByTime(5000);
    expect(s.totpSecondsLeft()).toBe(15);
    vi.advanceTimersByTime(15_000);
    expect(s.totpCode()).toBeNull();
  });

  it('đổi tài khoản thì xóa sạch giá trị cũ', () => {
    const s = store();
    s.reset('a1');
    s.reveal('password');
    s.reveal('note');
    s.reset('a2');
    expect(s.password()).toBeNull();
    expect(s.note()).toBeNull();
  });

  it('lỗi API được báo, không để lại giá trị', () => {
    api.getPassword.mockReturnValue(throwError(() => ({ error: { errorMessage: 'Không có quyền' } })));
    const s = store();
    s.reset('a1');
    s.reveal('password');
    expect(s.password()).toBeNull();
    expect(s.error()).toBeTruthy();
    expect(s.busy()).toBeNull();
  });

  it('sao chép dùng clipboard, và không làm gì khi đang ẩn', () => {
    const s = store();
    s.reset('a1');
    s.copy('password');
    expect(clipboard.copyText).not.toHaveBeenCalled();
    s.reveal('password');
    s.copy('password');
    expect(clipboard.copyText).toHaveBeenCalledWith('S3cret!');
  });

  it('không ghi vào localStorage/sessionStorage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const s = store();
    s.reset('a1');
    s.reveal('password');
    s.reveal('note');
    s.reveal('totp');
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});

import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TtsProfilesApiService } from '../../api/tts-profiles-api.service';
import { aTtsProfile } from '../../testing/tts-profile.fixtures';
import { TtsProfileFormDrawerComponent } from './tts-profile-form-drawer.component';

describe('TtsProfileFormDrawerComponent', () => {
  const api = { create: vi.fn(), update: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: TtsProfilesApiService, useValue: api },
        { provide: ToastService, useValue: { success: vi.fn() } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
      ],
    });
    TestBed.overrideComponent(TtsProfileFormDrawerComponent, { set: { template: '' } });
  });

  const open = (profile: ReturnType<typeof aTtsProfile> | null) => {
    const fixture = TestBed.createComponent(TtsProfileFormDrawerComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('profile', profile);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    const drawer = fixture.componentInstance as unknown as { save(): Promise<void>; serverError(): string | null };
    return { drawer, saved };
  };

  it('form thiếu thì không gọi API', async () => {
    await open(null).drawer.save();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('đang sửa thì PUT và báo đã lưu', async () => {
    api.update.mockReturnValue(of(aTtsProfile()));
    const { drawer, saved } = open(aTtsProfile());
    await drawer.save();
    expect(api.update).toHaveBeenCalledWith(aTtsProfile());
    expect(saved).toHaveBeenCalled();
  });

  it('BE từ chối thì giữ form và hiện thông báo của BE', async () => {
    api.update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { errorMessage: 'đã tồn tại' } })));
    const { drawer, saved } = open(aTtsProfile());
    await drawer.save();
    expect(drawer.serverError()).toBe('đã tồn tại');
    expect(saved).not.toHaveBeenCalled();
  });
});

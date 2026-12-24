import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TtsProfilesApiService } from '../api/tts-profiles-api.service';
import { aTtsProfile } from '../testing/tts-profile.fixtures';
import { TtsProfilesStore } from './tts-profiles.store';

describe('TtsProfilesStore', () => {
  const api = { list: vi.fn(), remove: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };
  let store: TtsProfilesStore;

  beforeEach(() => {
    vi.clearAllMocks();
    api.list.mockReturnValue(of([aTtsProfile()]));
    TestBed.configureTestingModule({
      providers: [
        TtsProfilesStore,
        { provide: TtsProfilesApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useValue: { t: (key: string) => key } },
      ],
    });
    store = TestBed.inject(TtsProfilesStore);
  });

  it('load: có danh sách và hết trạng thái tải', () => {
    store.load();
    expect(store.profiles()).toEqual([aTtsProfile()]);
    expect([store.loading(), store.error()]).toEqual([false, null]);
  });

  it('load lỗi: giữ thông báo của BE, không giữ dữ liệu cũ', () => {
    store.load();
    api.list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { errorMessage: 'hỏng' } })));
    store.load();
    expect([store.profiles(), store.error()]).toEqual([[], 'hỏng']);
  });

  it('remove: xoá xong tải lại và báo thành công', async () => {
    api.remove.mockReturnValue(of(undefined));
    expect(await store.remove('vieneu-v3')).toBe(true);
    expect(api.remove).toHaveBeenCalledWith('vieneu-v3');
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('toolMcrs.ttsProfiles.deleted');
  });

  it('remove lỗi: toast, trả false', async () => {
    api.remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    expect(await store.remove('vieneu-v3')).toBe(false);
    expect(toast.error).toHaveBeenCalled();
  });
});

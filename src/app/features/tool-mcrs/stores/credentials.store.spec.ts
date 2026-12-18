import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { CredentialsApiService } from '../api/credentials-api.service';
import { CredentialsStore } from './credentials.store';

const page = { items: [{ id: 'a1', title: null, site: 'github.com', username: 'ops', hasTotp: false, updatedAt: null }], page: 0, size: 10, totalElements: 1, totalPages: 1, counts: null };

describe('CredentialsStore', () => {
  let api: { search: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> };
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    api = { search: vi.fn(() => of(page)), remove: vi.fn(() => of(null)) };
    toast = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        CredentialsStore,
        { provide: CredentialsApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useValue: { t: (k: string) => k } },
      ],
    });
  });

  it('load: nạp hàng và thông tin trang', () => {
    const s = TestBed.inject(CredentialsStore);
    s.load({ q: 'git', page: 0, size: 10 });
    expect(api.search).toHaveBeenCalledWith({ q: 'git', page: 0, size: 10 });
    expect(s.rows()).toHaveLength(1);
    expect(s.page().totalElements).toBe(1);
    expect(s.loading()).toBe(false);
  });

  it('load lỗi: báo lỗi, không giả dữ liệu', () => {
    api.search.mockReturnValue(throwError(() => new Error('x')));
    const s = TestBed.inject(CredentialsStore);
    s.load();
    expect(s.rows()).toEqual([]);
    expect(s.error()).toBeTruthy();
  });

  it('remove thành công: toast và nạp lại', async () => {
    const s = TestBed.inject(CredentialsStore);
    s.load();
    api.search.mockClear();
    expect(await s.remove('a1')).toBe(true);
    expect(toast.success).toHaveBeenCalled();
    expect(api.search).toHaveBeenCalledTimes(1);
  });

  it('remove lỗi: toast lỗi, trả false, không nạp lại', async () => {
    api.remove.mockReturnValue(throwError(() => new Error('x')));
    const s = TestBed.inject(CredentialsStore);
    s.load();
    api.search.mockClear();
    expect(await s.remove('a1')).toBe(false);
    expect(toast.error).toHaveBeenCalled();
    expect(api.search).not.toHaveBeenCalled();
  });
});

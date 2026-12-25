import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { SecretApiService } from '../api/secret-api.service';
import type { Secret, TtsKey } from '../models/secret.model';
import { SecretsStore } from './secrets.store';

const key: Secret = { id: '1', category: 'GOOGLE_TTS', code: 'key-1', name: 'Project A', enabled: true };
const ordinary: Secret = { id: '2', category: 'KEYCLOAK', code: 'service', name: 'Service', enabled: true };
const page = (items: Secret[]) => ({
  items,
  page: 0,
  size: 10,
  totalElements: items.length,
  totalPages: 1,
  counts: null,
});
const ttsKey: TtsKey = { id: '1', used: 3, limit: 10, status: 'READY', resetAt: '2026-12-26T08:00:00Z' };

describe('SecretsStore', () => {
  const api = {
    search: vi.fn(),
    categories: vi.fn(),
    ttsKeys: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };
  const toast = { success: vi.fn(), error: vi.fn() };
  let store: SecretsStore;

  beforeEach(() => {
    vi.clearAllMocks();
    api.search.mockReturnValue(of(page([])));
    api.ttsKeys.mockReturnValue(of([ttsKey]));
    TestBed.configureTestingModule({
      providers: [SecretsStore, { provide: SecretApiService, useValue: api }, { provide: ToastService, useValue: toast }],
    });
    store = TestBed.inject(SecretsStore);
  });

  it('trang có GOOGLE_TTS gọi tts-keys một lần và ghép theo id', () => {
    api.search.mockReturnValue(of(page([key, ordinary])));
    store.load({ page: 0, size: 10 });
    expect(api.ttsKeys).toHaveBeenCalledTimes(1);
    expect(store.rows()).toEqual([{ ...key, tts: ttsKey }, { ...ordinary, tts: undefined }]);
  });

  it('trang không có GOOGLE_TTS không gọi tts-keys', () => {
    api.search.mockReturnValue(of(page([ordinary])));
    store.load({ page: 0, size: 10 });
    expect(api.ttsKeys).not.toHaveBeenCalled();
    expect(store.rows()).toEqual([{ ...ordinary, tts: undefined }]);
  });

  it('tts-keys lỗi vẫn hiện danh sách và báo toast', () => {
    api.search.mockReturnValue(of(page([key])));
    api.ttsKeys.mockReturnValue(throwError(() => new Error('offline')));
    store.load({ page: 0, size: 10 });
    expect(store.rows()).toEqual([{ ...key, tts: undefined }]);
    expect(toast.error).toHaveBeenCalled();
  });

  it('setEnabled không gửi secretValue', async () => {
    api.update.mockReturnValue(of(null));
    await store.setEnabled(key, false);
    expect(api.update).toHaveBeenCalledWith('1', expect.any(Object));
    expect(api.update.mock.calls[0][1]).not.toHaveProperty('secretValue');
  });

  it('phản hồi cũ về sau không đè trang mới', () => {
    const older = new Subject<ReturnType<typeof page>>();
    api.search.mockReturnValueOnce(older).mockReturnValueOnce(of(page([ordinary])));
    store.load({ page: 0, size: 10, keyword: 'old' });
    store.load({ page: 0, size: 10, keyword: 'new' });
    older.next(page([key]));
    expect(store.rows()).toEqual([{ ...ordinary, tts: undefined }]);
  });
});

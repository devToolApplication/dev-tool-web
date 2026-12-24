import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { FileApiService } from '../api/file-api.service';
import { FilesStore } from './files.store';

const criteria = { fileName: null, storageId: null, mimeType: null, page: 0, size: 10 };
const page = {
  items: [{ id: '1' }],
  page: 0,
  size: 10,
  totalElements: 1,
  totalPages: 1,
  counts: null,
};
const failure = new HttpErrorResponse({ error: { errorMessage: 'kho hỏng' }, status: 500 });

describe('FilesStore', () => {
  const api = { search: vi.fn(), remove: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn() };
  let store: FilesStore;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        FilesStore,
        { provide: FileApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    });
    store = TestBed.inject(FilesStore);
  });

  it('tải lỗi: hiện thông báo của BE, không giữ dữ liệu cũ', () => {
    api.search.mockReturnValueOnce(of(page)).mockReturnValueOnce(throwError(() => failure));
    store.load(criteria);
    expect(store.rows()).toHaveLength(1);
    store.load();
    expect(store.rows()).toEqual([]);
    expect(store.error()).toBe('kho hỏng');
    expect(store.loading()).toBe(false);
  });

  it('xoá được thì tải lại danh sách', async () => {
    api.search.mockReturnValue(of(page));
    api.remove.mockReturnValue(of(null));
    store.load(criteria);
    await expect(store.remove('1')).resolves.toBe(true);
    expect(api.search).toHaveBeenCalledTimes(2);
    expect(toast.success).toHaveBeenCalled();
  });

  it('xoá lỗi chỉ báo toast', async () => {
    api.remove.mockReturnValue(throwError(() => failure));
    await expect(store.remove('1')).resolves.toBe(false);
    expect(toast.error).toHaveBeenCalledWith('kho hỏng');
    expect(store.error()).toBeNull();
  });

  it('trang hiện tại rỗng thì lùi về trang trước', () => {
    const empty = { ...page, items: [], page: 1, totalElements: 10 };
    api.search.mockReturnValueOnce(of(empty)).mockReturnValueOnce(of(page));
    store.load({ ...criteria, page: 1 });
    expect(api.search).toHaveBeenLastCalledWith({ ...criteria, page: 0 });
    expect(store.rows()).toHaveLength(1);
  });
});

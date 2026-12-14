import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { ServiceTargetsApiService } from '../api/service-targets-api.service';
import type { ServiceTargetRow } from '../models/service-target.model';
import { ServiceTargetsStore } from './service-targets.store';

const row = (code: string, over: Partial<ServiceTargetRow> = {}): ServiceTargetRow => ({
  code, name: code, description: '', baseUrl: `http://${code}`, authType: 'NONE', secretCode: null, enabled: true,
  defaultTimeoutMs: 30000, defaultHeaders: {}, healthPath: '/h', jobCount: null, ...over,
});
const page = (items: ServiceTargetRow[]) => ({ items, page: 0, size: 10, totalElements: items.length, totalPages: 1, counts: null });

function setup(api: Partial<Record<keyof ServiceTargetsApiService, unknown>>) {
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  TestBed.configureTestingModule({
    providers: [ServiceTargetsStore, { provide: ServiceTargetsApiService, useValue: api }, { provide: ToastService, useValue: toast }],
  });
  return { store: TestBed.inject(ServiceTargetsStore), toast };
}

const problem = (status: number, errorMessage: string) => new HttpErrorResponse({ status, error: { errorMessage } });

describe('ServiceTargetsStore', () => {
  it('load nạp rows và phân trang', () => {
    const { store } = setup({ search: vi.fn().mockReturnValue(of(page([row('a'), row('b')]))) });
    store.load({ page: 0, size: 10 });
    expect(store.rows().map((r) => r.code)).toEqual(['a', 'b']);
    expect(store.page().totalElements).toBe(2);
    expect(store.error()).toBeNull();
  });

  it('load lỗi đặt error và xoá rows', () => {
    const { store } = setup({ search: vi.fn().mockReturnValue(throwError(() => problem(500, 'Boom'))) });
    store.load({ page: 0, size: 10 });
    expect(store.rows()).toEqual([]);
    expect(store.error()).toBe('Boom');
  });

  it('check lưu kết quả theo code và không đổi rows', () => {
    const search = vi.fn().mockReturnValue(of(page([row('a')])));
    const check = vi.fn().mockReturnValue(of({ ok: false, status: 403, latencyMs: 9, error: 'HTTP 403' }));
    const { store } = setup({ search, check });
    store.load({ page: 0, size: 10 });
    const before = store.rows();
    store.check('a');
    expect(store.checks()['a']).toEqual({ state: 'done', result: { ok: false, status: 403, latencyMs: 9, error: 'HTTP 403' } });
    expect(store.rows()).toBe(before);
    expect(store.issueCount()).toBe(1);
  });

  it('check lỗi mạng ghi kết quả không ok', () => {
    const { store } = setup({ search: vi.fn().mockReturnValue(of(page([row('a')]))), check: vi.fn().mockReturnValue(throwError(() => problem(404, 'Not found'))) });
    store.check('a');
    expect(store.checks()['a']).toMatchObject({ state: 'done', result: { ok: false, error: 'Not found' } });
  });

  it('remove 409 hiện thông báo kèm số job và giữ nguyên rows', async () => {
    const search = vi.fn().mockReturnValue(of(page([row('a')])));
    const remove = vi.fn().mockReturnValue(throwError(() => problem(409, 'Service is used by 2 job(s)')));
    const { store, toast } = setup({ search, remove });
    store.load({ page: 0, size: 10 });
    expect(await store.remove('a')).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('2 job'));
    expect(store.rows().map((r) => r.code)).toEqual(['a']);
  });

  it('remove thành công tải lại danh sách và xoá kết quả kiểm tra', async () => {
    const search = vi.fn().mockReturnValueOnce(of(page([row('a')]))).mockReturnValueOnce(of(page([])));
    const { store, toast } = setup({ search, remove: vi.fn().mockReturnValue(of(null)), check: vi.fn().mockReturnValue(of({ ok: true, status: 200, latencyMs: 1, error: null })) });
    store.load({ page: 0, size: 10 });
    store.check('a');
    expect(await store.remove('a')).toBe(true);
    expect(store.rows()).toEqual([]);
    expect(store.checks()['a']).toBeUndefined();
    expect(toast.success).toHaveBeenCalled();
  });
});

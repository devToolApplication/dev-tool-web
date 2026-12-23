import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetupsApiService } from '../api/setups-api.service';
import { toSetupRow } from '../models/setup/setup.mapper';
import { SetupsStore } from './setups.store';

describe('SetupsStore', () => {
  let api: { searchSetups: ReturnType<typeof vi.fn>; getSetupCounts: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    api = { searchSetups: vi.fn(), getSetupCounts: vi.fn().mockReturnValue(of({ total: 11 })) };
    TestBed.configureTestingModule({ providers: [SetupsStore, { provide: SetupsApiService, useValue: api }] });
  });

  it('loadPage thành công → rows, counts, page', () => {
    api.searchSetups.mockReturnValue(of({ items: [toSetupRow({ code: 'A' })], page: 1, size: 10, totalElements: 11, totalPages: 2 }));
    const s = TestBed.inject(SetupsStore);
    s.loadPage({ page: 1 });
    expect(s.rows().length).toBe(1);
    expect(s.counts()?.total).toBe(11);
    expect(s.page()).toEqual({ page: 1, size: 10, totalElements: 11 });
    expect(s.isLoading()).toBe(false);
  });

  it('lỗi → error là errorMessage backend, rows rỗng (không dữ liệu giả)', () => {
    api.searchSetups.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { errorCode: 'X', errorMessage: 'Dịch vụ lỗi' } })));
    const s = TestBed.inject(SetupsStore);
    s.loadPage({});
    expect(s.error()).toBe('Dịch vụ lỗi');
    expect(s.rows()).toEqual([]);
  });

  it('phản hồi cũ đến sau không ghi đè phản hồi mới', () => {
    const first = new Subject<unknown>();
    api.searchSetups.mockReturnValueOnce(first).mockReturnValueOnce(of({ items: [toSetupRow({ code: 'NEW' })], page: 0, size: 10, totalElements: 1, totalPages: 1 }));
    const s = TestBed.inject(SetupsStore);
    s.loadPage({ q: 'a' });
    s.loadPage({ q: 'b' });
    first.next({ items: [toSetupRow({ code: 'OLD' })], page: 0, size: 10, totalElements: 1, totalPages: 1 });
    expect(s.rows()[0].code).toBe('NEW');
  });

  it('isEmpty chỉ đúng sau khi tải xong và không có dòng', () => {
    api.searchSetups.mockReturnValue(of({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }));
    const s = TestBed.inject(SetupsStore);
    expect(s.isEmpty()).toBe(false);
    s.loadPage({});
    expect(s.isEmpty()).toBe(true);
  });

  it('số đếm tải riêng: lỗi thì giữ số cũ và danh sách vẫn hiện', () => {
    api.searchSetups.mockReturnValue(of({ items: [toSetupRow({ code: 'A' })], page: 0, size: 10, totalElements: 1, totalPages: 1 }));
    const s = TestBed.inject(SetupsStore);
    s.loadPage({});
    api.getSetupCounts.mockReturnValue(throwError(() => new Error('counts')));
    s.loadPage({});
    expect(s.counts()?.total).toBe(11);
    expect(s.rows().length).toBe(1);
    expect(s.error()).toBeNull();
  });
});

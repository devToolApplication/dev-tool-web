import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { AiJobsListStore } from './ai-jobs-list.store';

function setup(search: ReturnType<typeof vi.fn>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [AiJobsListStore, { provide: AiJobsApiService, useValue: { searchJobs: search } }] });
  return TestBed.inject(AiJobsListStore);
}
const page = { items: [{ id: 'j1' }], page: 1, size: 10, totalElements: 11 };

describe('AiJobsListStore', () => {
  it('tải trang → rows, page và hasLoaded được cập nhật', () => {
    const store = setup(vi.fn().mockReturnValue(of(page)));
    store.loadPage({ page: 1 });
    expect(store.rows()).toHaveLength(1);
    expect(store.page()).toEqual({ page: 1, size: 10, totalElements: 11 });
    expect(store.hasLoaded()).toBe(true);
    expect(store.isLoading()).toBe(false);
    expect(store.isEmpty()).toBe(false);
  });

  it('lỗi tải → rows rỗng, có error, không coi là trống', () => {
    const store = setup(vi.fn().mockReturnValue(throwError(() => new Error('x'))));
    store.loadPage({});
    expect(store.rows()).toEqual([]);
    expect(store.error()).toBeTruthy();
    expect(store.isEmpty()).toBe(false);
  });

  it('không có dữ liệu → isEmpty', () => {
    const store = setup(vi.fn().mockReturnValue(of({ items: [], page: 0, size: 10, totalElements: 0 })));
    store.loadPage({});
    expect(store.isEmpty()).toBe(true);
  });
});

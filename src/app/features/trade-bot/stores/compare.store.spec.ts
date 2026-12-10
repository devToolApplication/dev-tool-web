import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ReviewsApiService } from '../api/reviews-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { SetupsApiService } from '../api/setups-api.service';
import type { AiJob } from '../models/ai-job/ai-job.model';
import { AiJobsStore } from './ai-jobs.store';
import { CompareStore } from './compare.store';

const run = (id: string) => ({ runId: id, setupCode: 'S1', version: 1 });

function setup(over: { getRun?: ReturnType<typeof vi.fn>; comparison?: unknown } = {}) {
  TestBed.resetTestingModule();
  const finished$ = new Subject<AiJob>();
  const runs = {
    getRun: over.getRun ?? vi.fn((id: string) => of(run(id))),
    getComparison: vi.fn().mockReturnValue(of('comparison' in over ? over.comparison : { markdown: '# so sánh' })),
  };
  TestBed.configureTestingModule({
    providers: [
      CompareStore,
      { provide: RunsApiService, useValue: runs },
      { provide: SetupsApiService, useValue: { getVersion: vi.fn().mockReturnValue(of({ spec: { x: 1 } })) } },
      { provide: ReviewsApiService, useValue: { listReviews: vi.fn().mockReturnValue(of([{ id: 'rv' }])) } },
      { provide: AiJobsStore, useValue: { finished$: finished$.asObservable() } },
    ],
  });
  return { store: TestBed.inject(CompareStore), runs, finished$ };
}

describe('CompareStore', () => {
  it('thiếu a hoặc b → missing, không gọi API', () => {
    const { store, runs } = setup();
    store.load('r1', null);
    expect(store.missing()).toBe(true);
    expect(runs.getRun).not.toHaveBeenCalled();
  });

  it('đủ hai run → nạp hai bên kèm spec, review và nhận xét so sánh', () => {
    const { store } = setup();
    store.load('r1', 'r2');
    expect(store.missing()).toBe(false);
    expect(store.a()?.run.runId).toBe('r1');
    expect(store.b()?.spec).toEqual({ x: 1 });
    expect(store.a()?.review?.id).toBe('rv');
    expect(store.comparison()).toBe('# so sánh');
    expect(store.isLoading()).toBe(false);
  });

  it('một run lỗi → có error, hết loading', () => {
    const { store } = setup({ getRun: vi.fn().mockReturnValue(throwError(() => new Error('x'))) });
    store.load('r1', 'r2');
    expect(store.error()).toBeTruthy();
    expect(store.isLoading()).toBe(false);
  });

  it('job COMPARE_RUNS của đúng cặp run xong → tải lại nhận xét; cặp khác bỏ qua', () => {
    const { store, runs, finished$ } = setup({ comparison: null });
    store.load('r1', 'r2');
    expect(store.comparison()).toBeNull();
    runs.getComparison.mockReturnValue(of({ markdown: 'mới' }));
    const job = (a: string, b: string) => ({ type: 'COMPARE_RUNS', status: 'SUCCEEDED', target: { runA: a, runB: b } }) as unknown as AiJob;
    finished$.next(job('x', 'y'));
    expect(store.comparison()).toBeNull();
    finished$.next(job('r1', 'r2'));
    expect(store.comparison()).toBe('mới');
  });
});

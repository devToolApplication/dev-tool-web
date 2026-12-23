import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExperimentsApiService } from '../api/experiments-api.service';
import { toExperiment, toExperimentDetail, toLeaderboardRow } from '../models/experiment/experiment.mapper';
import { ExperimentsStore } from './experiments.store';

const exp = (id: string) => toExperiment({ id, title: id, intent: 'x', status: 'OPEN', budget: { maxRuns: 50, used: 10, maxConcurrent: 4 }, runsSummary: { pass: 2, running: 1, total: 10 }, createdAt: '2026-01-01' });

describe('experiment mappers', () => {
  it('trường thiếu có giá trị an toàn; notes thiếu là null', () => {
    const d = toExperimentDetail({ id: 'e' });
    expect(d.notes).toBeNull();
    expect(d.draftSetups).toBeNull();
    expect(d.runsSummary).toBeNull();
    expect(d.budget.maxRuns).toBe(0);
    expect(d.status).toBe('OPEN');
  });
  it('notes có thì map đủ; leaderboard lấy setup lồng nhau và check trượt', () => {
    expect(toExperimentDetail({ id: 'e', notes: [{ at: 'a', text: 't' }] }).notes).toEqual([{ at: 'a', text: 't' }]);
    expect(toLeaderboardRow({ runId: 'r', setup: { code: 'S', version: 3 }, pass: false, failedChecks: ['maxDd', 5] })).toMatchObject({ setupCode: 'S', version: 3, failedChecks: ['maxDd'], pass: false });
  });
});

describe('ExperimentsStore', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const make = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [ExperimentsStore, { provide: ExperimentsApiService, useValue: api }] });
    return TestBed.inject(ExperimentsStore);
  };
  beforeEach(() => {
    api = {
      searchExperiments: vi.fn().mockReturnValue(of({ items: [exp('a')], page: 0, size: 10, totalElements: 1, totalPages: 1, counts: null })),
      getExperiment: vi.fn().mockReturnValue(of(toExperimentDetail({ id: 'a', title: 'a' }))),
      getLeaderboard: vi.fn().mockReturnValue(of([])),
    };
  });

  it('tải danh sách và trạng thái trang', () => {
    const s = make();
    s.loadList({ page: 0, size: 10 });
    expect(s.rows()).toHaveLength(1);
    expect(s.page().totalElements).toBe(1);
    expect(s.hasLoaded()).toBe(true);
  });

  it('lỗi danh sách → error và rows rỗng', () => {
    api['searchExperiments'].mockReturnValue(throwError(() => new Error('x')));
    const s = make();
    s.loadList({});
    expect(s.error()).toBeTruthy();
    expect(s.rows()).toEqual([]);
  });

  it('lỗi riêng bảng xếp hạng không làm mất chi tiết', () => {
    api['getLeaderboard'].mockReturnValue(throwError(() => new Error('lb')));
    const s = make();
    s.loadDetail('a');
    expect(s.detail()?.id).toBe('a');
    expect(s.leaderboardError()).toBeTruthy();
    expect(s.detailError()).toBeNull();
  });

  it('lỗi chi tiết → detailError', () => {
    api['getExperiment'].mockReturnValue(throwError(() => new Error('d')));
    const s = make();
    s.loadDetail('a');
    expect(s.detailError()).toBeTruthy();
    expect(s.detail()).toBeNull();
  });
});

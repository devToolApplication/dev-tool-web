import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { InstrumentsApiService } from '../api/instruments-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { toRun } from '../models/run/run.mapper';
import { ChartChoicesStore } from './chart-choices.store';

function setup(instruments: unknown, runs: unknown) {
  TestBed.configureTestingModule({
    providers: [ChartChoicesStore, { provide: InstrumentsApiService, useValue: { searchInstruments: vi.fn(() => instruments) } }, { provide: RunsApiService, useValue: { searchRuns: vi.fn(() => runs) } }],
  });
  return TestBed.inject(ChartChoicesStore);
}

describe('ChartChoicesStore', () => {
  it('load: lấy symbol coin và run gần đây', () => {
    const s = setup(of({ items: [{ symbol: 'BTCUSDT' }, { symbol: 'ETHUSDT' }] }), of({ items: [toRun({ runId: 'r1', status: 'DONE', mode: 'WALK_FORWARD' })] }));
    s.load();
    expect(s.symbols()).toEqual(['BTCUSDT', 'ETHUSDT']);
    expect(s.runs().map((r) => r.runId)).toEqual(['r1']);
  });

  it('lỗi một nguồn → nguồn đó rỗng, nguồn kia vẫn có dữ liệu', () => {
    const s = setup(throwError(() => new Error('x')), of({ items: [toRun({ runId: 'r1', status: 'DONE', mode: 'WALK_FORWARD' })] }));
    s.load();
    expect(s.symbols()).toEqual([]);
    expect(s.runs()).toHaveLength(1);
  });
});

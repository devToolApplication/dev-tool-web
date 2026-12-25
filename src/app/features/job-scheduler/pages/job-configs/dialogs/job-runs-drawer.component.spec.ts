import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { JobConfigsApiService } from '../../../api/job-configs-api.service';
import { JobSchedulerModule } from '../../../job-scheduler.module';
import { JobRunsDrawerComponent } from './job-runs-drawer.component';
import type { JobRunRow, JobRunStatus } from '../../../models/job-config.model';

const run: JobRunRow = {
  id: 'run-a',
  triggerType: 'MANUAL',
  status: 'FAILED',
  startedAt: '2026-01-01T00:00:00Z',
  durationMs: 200,
  httpStatus: 502,
  error: 'Bad gateway',
};
const page = (items: JobRunRow[]) => ({
  items,
  page: 0,
  size: 10,
  totalElements: items.length,
  totalPages: 1,
  counts: null,
});
type TestComponent = {
  rows: () => readonly JobRunRow[];
  page: () => { page: number; size: number; totalElements: number };
  loading: () => boolean;
  error: () => string | null;
  onStatusChange: (status: string | null) => void;
  retry: () => void;
};

function setup(runs: ReturnType<typeof vi.fn>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [JobSchedulerModule],
    providers: [{ provide: JobConfigsApiService, useValue: { runs } }],
  });
  TestBed.overrideComponent(JobRunsDrawerComponent, { set: { template: '' } });
  const fixture = TestBed.createComponent(JobRunsDrawerComponent);
  fixture.componentRef.setInput('code', 'job-a');
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance as unknown as TestComponent };
}

describe('JobRunsDrawerComponent', () => {
  it('ignores a response for the previous job code without refetch loops', () => {
    const stale = new Subject<ReturnType<typeof page>>();
    const runs = vi
      .fn()
      .mockReturnValueOnce(stale)
      .mockReturnValueOnce(of(page([run])));
    const { fixture, component } = setup(runs);
    expect(runs).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('code', 'job-b');
    fixture.detectChanges();
    stale.next(page([]));
    stale.complete();
    expect(runs).toHaveBeenCalledTimes(2);
    expect(component.rows().map((item) => item.id)).toEqual(['run-a']);
    fixture.destroy();
  });

  it('resets page when filtering status', () => {
    const runs = vi.fn().mockReturnValue(of(page([run])));
    const { fixture, component } = setup(runs);
    component.onStatusChange('FAILED');
    expect(runs).toHaveBeenLastCalledWith('job-a', {
      page: 0,
      size: 10,
      status: 'FAILED' satisfies JobRunStatus,
    });
    expect(component.page().page).toBe(0);
    fixture.destroy();
  });

  it('shows empty and error states and allows retry', () => {
    const runs = vi
      .fn()
      .mockReturnValueOnce(of(page([])))
      .mockReturnValueOnce(
        throwError(
          () => new HttpErrorResponse({ status: 500, error: { errorMessage: 'Runs unavailable' } }),
        ),
      )
      .mockReturnValueOnce(of(page([run])));
    const { fixture, component } = setup(runs);
    expect(component.rows()).toEqual([]);
    component.retry();
    expect(component.error()).toBe('Runs unavailable');
    component.retry();
    expect(component.error()).toBeNull();
    expect(component.rows()).toEqual([run]);
    fixture.destroy();
  });
});

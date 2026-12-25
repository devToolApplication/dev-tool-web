import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { JobConfigsApiService } from '../api/job-configs-api.service';
import type { JobConfigRow } from '../models/job-config.model';
import { JobConfigsStore } from './job-configs.store';

const row: JobConfigRow = {
  code: 'job-a',
  name: 'Job A',
  description: '',
  cron: '* * * * *',
  timezone: 'Asia/Ho_Chi_Minh',
  enabled: true,
  target: {
    kind: 'URL',
    method: 'POST',
    url: 'https://example.test',
    headers: {},
    body: {},
    timeoutMs: 30000,
    injectJobContext: false,
  },
  authType: 'NONE',
  secretCode: null,
  lastStatus: null,
  lastRunAt: null,
  advanced: {
    retry: {
      enabled: false,
      maxAttempts: 1,
      backoffType: 'FIXED',
      initialDelayMs: 0,
      maxDelayMs: 0,
      retryOnStatusCodes: [408],
    },
    timeout: { connectTimeoutMs: 10000, requestTimeoutMs: 30000, totalTimeoutMs: 30000 },
    concurrencyPolicy: 'ALLOW',
    misfirePolicy: 'RUN_ONCE',
    maxRunningInstances: 1,
  },
};
const page = { items: [row], page: 0, size: 10, totalElements: 1, totalPages: 1, counts: null };

function setup(api: Partial<Record<keyof JobConfigsApiService, unknown>>) {
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      JobConfigsStore,
      { provide: JobConfigsApiService, useValue: api },
      { provide: ToastService, useValue: toast },
    ],
  });
  return { store: TestBed.inject(JobConfigsStore), toast };
}

describe('JobConfigsStore', () => {
  it('ignores stale search results', () => {
    const first = new Subject<typeof page>();
    const search = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(of({ ...page, page: 1, items: [] }));
    const { store } = setup({ search });
    store.load({ page: 0, size: 10 });
    store.load({ page: 1, size: 10 });
    first.next(page);
    expect(store.rows()).toEqual([]);
    expect(store.page().page).toBe(1);
  });

  it('deduplicates pending actions and preserves rows on failure', () => {
    const run = vi.fn().mockReturnValue(new Subject());
    const search = vi.fn().mockReturnValue(of(page));
    const { store, toast } = setup({ search, runNow: run, setEnabled: vi.fn(), remove: vi.fn() });
    store.load();
    store.run('job-a');
    store.run('job-a');
    expect(run).toHaveBeenCalledOnce();
    expect(store.pending().has('job-a')).toBe(true);
    (run.mock.results[0].value as Subject<unknown>).error(
      new HttpErrorResponse({ status: 500, error: { errorMessage: 'BE failed' } }),
    );
    expect(store.rows()).toEqual([row]);
    expect(toast.error).toHaveBeenCalledWith('BE failed');
  });

  it('toggle and delete guard duplicate code requests', async () => {
    const toggleResponse = new Subject<JobConfigRow>();
    const deleteResponse = new Subject<null>();
    const toggle = vi.fn().mockReturnValue(toggleResponse);
    const remove = vi.fn().mockReturnValue(deleteResponse);
    const { store } = setup({
      search: vi.fn().mockReturnValue(of(page)),
      setEnabled: toggle,
      remove,
    });
    store.toggle(row);
    store.toggle(row);
    expect(toggle).toHaveBeenCalledOnce();
    toggleResponse.next({ ...row, enabled: false });
    store.remove('job-a');
    const duplicate = store.remove('job-a');
    expect(remove).toHaveBeenCalledOnce();
    deleteResponse.next(null);
    await expect(duplicate).resolves.toBe(false);
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { JobConfigsApiService } from '../../api/job-configs-api.service';
import { SecretsApiService } from '../../api/secrets-api.service';
import { ServiceTargetsApiService } from '../../api/service-targets-api.service';
import { JobSchedulerModule } from '../../job-scheduler.module';
import { JobRunsDrawerComponent } from './dialogs/job-runs-drawer.component';
import type { JobConfigRow } from '../../models/job-config.model';
import { JobConfigsPage } from './job-configs.page';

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
      retryOnStatusCodes: [],
    },
    timeout: { connectTimeoutMs: 10000, requestTimeoutMs: 30000, totalTimeoutMs: 30000 },
    concurrencyPolicy: 'ALLOW',
    misfirePolicy: 'RUN_ONCE',
    maxRunningInstances: 1,
  },
};

function setup(permissions: string[], confirmed = true) {
  TestBed.resetTestingModule();
  const api = {
    search: vi
      .fn()
      .mockReturnValue(
        of({ items: [row], page: 0, size: 10, totalElements: 1, totalPages: 1, counts: null }),
      ),
    runNow: vi.fn().mockReturnValue(of({})),
    setEnabled: vi.fn().mockReturnValue(of(row)),
    remove: vi.fn().mockReturnValue(of(null)),
  };
  const confirm = { confirm: vi.fn().mockResolvedValue(confirmed) };
  TestBed.configureTestingModule({
    imports: [JobSchedulerModule],
    providers: [
      provideRouter([]),
      {
        provide: PermissionService,
        useValue: { has: (permission: string) => permissions.includes(permission) },
      },
      { provide: JobConfigsApiService, useValue: api },
      { provide: ServiceTargetsApiService, useValue: { options: () => of([]) } },
      { provide: SecretsApiService, useValue: { options: () => of([]) } },
      { provide: ConfirmDialogService, useValue: confirm },
    ],
  });
  TestBed.overrideComponent(JobRunsDrawerComponent, { set: { template: '' } });
  const fixture = TestBed.createComponent(JobConfigsPage);
  fixture.detectChanges();
  return { fixture, api, confirm, text: () => fixture.nativeElement.textContent as string };
}

describe('JobConfigsPage', () => {
  it('hides write and run actions without the matching permissions', () => {
    const { fixture, text } = setup(['JOB_SCHEDULER_READ']);
    expect(text()).not.toContain('Thêm job');
    const component = fixture.componentInstance as unknown as { config(): { rowActions?: readonly { id: string; visible?: (row: JobConfigRow) => boolean }[] } };
    const actions = component.config().rowActions ?? [];
    expect(actions.filter((action) => action.visible?.(row) ?? true).map((action) => action.id)).toEqual(['history']);
  });

  it('confirms run before calling the API and does nothing on cancel', async () => {
    const accepted = setup(['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN']);
    const component = accepted.fixture.componentInstance as unknown as Record<
      string,
      (row: JobConfigRow) => Promise<void>
    >;
    await component['run'](row);
    expect(accepted.confirm.confirm).toHaveBeenCalledOnce();
    expect(accepted.api.runNow).toHaveBeenCalledWith('job-a');
    accepted.fixture.destroy();
    const canceled = setup(['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN'], false);
    const canceledComponent = canceled.fixture.componentInstance as unknown as Record<
      string,
      (row: JobConfigRow) => Promise<void>
    >;
    await canceledComponent['run'](row);
    expect(canceled.api.runNow).not.toHaveBeenCalled();
  });

  it('confirms delete before removing a job', async () => {
    const { fixture, api, confirm } = setup(['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_WRITE']);
    const component = fixture.componentInstance as unknown as Record<
      string,
      (row: JobConfigRow) => Promise<void>
    >;
    await component['remove'](row);
    expect(confirm.confirm).toHaveBeenCalledOnce();
    expect(api.remove).toHaveBeenCalledWith('job-a');
  });

  it('keeps filters in query parameters and requests only the page', () => {
    const { fixture, api } = setup(['JOB_SCHEDULER_READ']);
    const component = fixture.componentInstance as unknown as {
      onEnabledFilter(value: string): void;
      applyFilters(criteria: Record<string, unknown>): void;
    };
    component.onEnabledFilter('off');
    component.applyFilters({ keyword: 'job', lastStatus: 'FAILED' });
    expect(api.search).toHaveBeenCalledTimes(3);
    expect(api.search).toHaveBeenLastCalledWith({
      page: 0,
      size: 10,
      keyword: 'job',
      enabled: false,
      lastStatus: 'FAILED',
    });
  });

  it('selects enabled and resets pagination when the ON chip is chosen', () => {
    const { fixture, api } = setup(['JOB_SCHEDULER_READ']);
    const component = fixture.componentInstance as unknown as { onEnabledFilter(value: string): void };
    component.onEnabledFilter('on');
    expect(api.search).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true, page: 0 }));
  });
});

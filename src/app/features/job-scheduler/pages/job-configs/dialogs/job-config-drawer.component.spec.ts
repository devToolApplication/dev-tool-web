import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { JobConfigsApiService } from '../../../api/job-configs-api.service';
import { SecretsApiService } from '../../../api/secrets-api.service';
import { ServiceTargetsApiService } from '../../../api/service-targets-api.service';
import { JobSchedulerModule } from '../../../job-scheduler.module';
import { JobConfigDrawerComponent } from './job-config-drawer.component';

function setup(apiOverrides: Record<string, unknown> = {}) {
  TestBed.resetTestingModule();
  const api = {
    get: vi.fn(),
    create: vi.fn().mockReturnValue(of({})),
    update: vi.fn().mockReturnValue(of({})),
    ...apiOverrides,
  };
  TestBed.configureTestingModule({
    imports: [JobSchedulerModule],
    providers: [
      provideRouter([]),
      { provide: JobConfigsApiService, useValue: api },
      { provide: ServiceTargetsApiService, useValue: { options: () => of([]) } },
      { provide: SecretsApiService, useValue: { options: () => of([]) } },
    ],
  });
  const fixture = TestBed.createComponent(JobConfigDrawerComponent);
  fixture.componentRef.setInput('open', true);
  fixture.componentRef.setInput('code', null);
  fixture.detectChanges();
  return { fixture, api, component: fixture.componentInstance as unknown as Record<string, any> };
}

describe('JobConfigDrawerComponent', () => {
  it('shows the backend cron error and remains open', async () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errorMessage: 'Invalid cron expression' },
    });
    const { component } = setup({ create: vi.fn().mockReturnValue(throwError(() => error)) });
    component['form'].patchValue({
      code: 'job-a',
      name: 'Job A',
      cron: 'invalid',
      targetKind: 'URL',
      url: 'https://example.test',
      headersText: '{}',
      bodyText: '{}',
    });
    await component['save']();
    expect(component['serverError']()).toBe('Invalid cron expression');
  });

  it('keeps save busy until the API responds', async () => {
    const response = new Subject<unknown>();
    const { component } = setup({ create: vi.fn().mockReturnValue(response) });
    component['form'].patchValue({
      code: 'job-a',
      name: 'Job A',
      cron: '* * * * *',
      targetKind: 'URL',
      url: 'https://example.test',
      headersText: '{}',
      bodyText: '{}',
    });
    const save = component['save']();
    expect(component['saving']()).toBe(true);
    response.next({});
    response.complete();
    await save;
    expect(component['saving']()).toBe(false);
  });
});

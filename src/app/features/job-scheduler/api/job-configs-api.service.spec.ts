import { toJobConfigRow } from '../models/job-config.mapper';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { JobConfigsApiService } from './job-configs-api.service';

const base = `${environment.apiUrl.jobSchedulerAdminUrl}/job-configs`;
const job = {
  code: 'job-a',
  name: 'Job A',
  cron: '* * * * *',
  enabled: false,
  target: {
    kind: 'URL',
    method: 'POST',
    url: 'https://example.test',
    headers: {},
    timeoutMs: 30000,
  },
  auth: { type: 'NONE' },
};

describe('JobConfigsApiService', () => {
  it('search maps the page and forwards all filters', async () => {
    const http = setupHttp();
    const api = TestBed.inject(JobConfigsApiService);
    const result = firstValueFrom(
      api.search({ page: 1, size: 20, keyword: 'job', enabled: false, lastStatus: 'FAILED' }),
    );
    const request = http.expectOne((r) => r.url === base);
    expect(request.request.params.toString()).toContain('lastStatus=FAILED');
    expect(request.request.params.toString()).toContain('enabled=false');
    request.flush(
      envelope({
        data: [job],
        metadata: { pageNumber: 1, pageSize: 20, totalElements: 1, totalPages: 1 },
      }),
    );
    expect((await result).items[0].code).toBe('job-a');
    http.verify();
  });

  it('reads the job straight from data for get and sends run action', async () => {
    const http = setupHttp();
    const api = TestBed.inject(JobConfigsApiService);
    const getResult = firstValueFrom(api.get('job-a'));
    http.expectOne(`${base}/job-a`).flush(envelope(job));
    expect((await getResult).name).toBe('Job A');
    const runResult = firstValueFrom(api.runNow('job-a'));
    const runRequest = http.expectOne(`${base}/job-a/actions/run`);
    expect(runRequest.request.method).toBe('POST');
    expect(runRequest.request.headers.get('Idempotency-Key')).toBeTruthy();
    runRequest.flush(envelope({ jobRunId: 'run-1' }));
    expect(await runResult).toEqual({ jobRunId: 'run-1' });
  });

  it('uses the enabled action route and sends an idempotency key', async () => {
    const http = setupHttp();
    const api = TestBed.inject(JobConfigsApiService);
    const result = firstValueFrom(api.setEnabled('job-a', false));
    const request = http.expectOne(`${base}/job-a/actions/disable`);
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Idempotency-Key')).toBeTruthy();
    request.flush(envelope({ ...job, enabled: false }));
    expect((await result).enabled).toBe(false);
  });

  it('reads run history as a page', async () => {
    const http = setupHttp();
    const api = TestBed.inject(JobConfigsApiService);
    const result = firstValueFrom(api.runs('job-a', { page: 0, size: 10, status: 'FAILED' }));
    const request = http.expectOne((r) => r.url === `${base}/job-a/runs`);
    expect(request.request.params.get('status')).toBe('FAILED');
    request.flush(
      envelope({
        data: [
          {
            runId: 'r1',
            triggerType: 'MANUAL',
            status: 'FAILED',
            startedAt: '2026-01-01T00:00:00Z',
          },
        ],
        metadata: {},
      }),
    );
    expect((await result).items[0].id).toBe('r1');
    http.verify();
  });

  it('sends an Idempotency-Key when creating a job', () => {
    const http = setupHttp();
    const api = TestBed.inject(JobConfigsApiService);
    api.create(toJobConfigRow(job) as never).subscribe();
    const request = http.expectOne(base);
    expect(request.request.headers.get('Idempotency-Key')).toBeTruthy();
    request.flush(envelope(job));
  });
});

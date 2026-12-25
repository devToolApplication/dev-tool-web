import { describe, expect, it } from 'vitest';
import { toJobConfigBody, toJobConfigRow } from './job-config.mapper';
import type { JobConfigRow } from './job-config.model';

const retry = {
  enabled: true,
  maxAttempts: 3,
  backoffType: 'EXPONENTIAL' as const,
  initialDelayMs: 200,
  maxDelayMs: 5000,
  retryOnStatusCodes: [408, 429, 503],
};

describe('job config mapper', () => {
  it('treats a missing target kind as URL and preserves unknown legacy auth type', () => {
    const row = toJobConfigRow({
      code: 'legacy',
      target: { url: 'https://example.test/run', method: 'POST', headers: {}, timeoutMs: 30000 },
      auth: { type: 'KEYCLOAK_CLIENT_CREDENTIALS', keycloak: { clientSecret: '***' } },
    });
    expect(row.target.kind).toBe('URL');
    expect(row.authType).toBe('KEYCLOAK_CLIENT_CREDENTIALS');
    expect(row.secretCode).toBeNull();
  });

  it('omits auth and URL from SERVICE payload and preserves advanced values', () => {
    const row: JobConfigRow = {
      code: 'service-job',
      name: 'Service job',
      description: '',
      cron: '* * * * *',
      timezone: 'Asia/Ho_Chi_Minh',
      enabled: false,
      target: {
        kind: 'SERVICE',
        serviceCode: 'svc',
        path: '/run',
        method: 'POST',
        headers: {},
        body: {},
        timeoutMs: null,
        injectJobContext: false,
      },
      authType: 'NONE',
      secretCode: null,
      lastStatus: null,
      lastRunAt: null,
      advanced: {
        retry,
        timeout: { connectTimeoutMs: 10000, requestTimeoutMs: 30000, totalTimeoutMs: 30000 },
        concurrencyPolicy: 'ALLOW',
        misfirePolicy: 'RUN_ONCE',
        maxRunningInstances: 1,
      },
    };
    const body = toJobConfigBody({ ...row, auth: { type: 'SECRET_REF', secretCode: 'ignored' } });
    expect(body).not.toHaveProperty('auth');
    expect(body['target']).not.toHaveProperty('url');
    expect(body['target']).not.toHaveProperty('timeoutMs');
    expect(body['retry']).toEqual(retry);
  });

  it('never sends a masked legacy auth value', () => {
    const body = toJobConfigBody({
      code: 'legacy',
      name: 'Legacy',
      description: '',
      cron: '* * * * *',
      timezone: 'UTC',
      enabled: false,
      target: {
        kind: 'URL',
        method: 'POST',
        url: 'https://example.test',
        headers: {},
        body: {},
        timeoutMs: 30000,
        injectJobContext: false,
      },
      secretCode: null,
      auth: null,
      advanced: {
        retry,
        timeout: { connectTimeoutMs: 10000, requestTimeoutMs: 30000, totalTimeoutMs: 30000 },
        concurrencyPolicy: 'ALLOW',
        misfirePolicy: 'RUN_ONCE',
        maxRunningInstances: 1,
      },
    });
    expect(body).not.toHaveProperty('auth');
    expect(JSON.stringify(body)).not.toContain('***');
  });
});

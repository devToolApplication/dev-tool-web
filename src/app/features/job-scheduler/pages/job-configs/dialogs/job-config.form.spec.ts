import { describe, expect, it } from 'vitest';
import { buildJobConfigForm, toJobConfigInput } from './job-config.form';
import type { JobConfigRow } from '../../../models/job-config.model';

const legacy: JobConfigRow = {
  code: 'legacy',
  name: 'Legacy',
  description: '',
  cron: '* * * * *',
  timezone: 'UTC',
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
  authType: 'KEYCLOAK_CLIENT_CREDENTIALS',
  secretCode: null,
  lastStatus: null,
  lastRunAt: null,
  advanced: {
    retry: {
      enabled: true,
      maxAttempts: 2,
      backoffType: 'FIXED',
      initialDelayMs: 100,
      maxDelayMs: 1000,
      retryOnStatusCodes: [418, 503],
    },
    timeout: { connectTimeoutMs: 10000, requestTimeoutMs: 30000, totalTimeoutMs: 30000 },
    concurrencyPolicy: 'ALLOW',
    misfirePolicy: 'RUN_ONCE',
    maxRunningInstances: 1,
  },
};

describe('job config form', () => {
  it('defaults new jobs to disabled and locks code while editing', () => {
    expect(buildJobConfigForm().controls.enabled.value).toBe(false);
    const form = buildJobConfigForm(legacy);
    expect(form.controls.code.disabled).toBe(true);
    expect(form.invalid).toBe(true);
  });

  it('requires a valid destination for SERVICE and URL jobs', () => {
    const serviceForm = buildJobConfigForm();
    serviceForm.patchValue({
      code: 'job-a',
      name: 'Job A',
      cron: '* * * * *',
      targetKind: 'SERVICE',
    });
    expect(serviceForm.errors?.['serviceRequired']).toBe(true);
    expect(serviceForm.errors?.['pathInvalid']).toBe(true);
    const urlForm = buildJobConfigForm();
    urlForm.patchValue({ code: 'job-a', name: 'Job A', cron: '* * * * *', targetKind: 'URL', url: 'file:///tmp/x' });
    expect(urlForm.errors?.['urlInvalid']).toBe(true);
  });

  it('rejects invalid JSON and legacy auth until explicitly replaced', () => {
    const form = buildJobConfigForm(legacy);
    form.controls.headersText.setValue('{bad');
    expect(form.errors?.['headersJson']).toBeTruthy();
    form.controls.headersText.setValue('{}');
    form.controls.authType.setValue('NONE');
    expect(form.errors?.['legacyAuth']).toBeUndefined();
  });

  it('requires resolving masked secret headers before an update can be saved', () => {
    const form = buildJobConfigForm(legacy);
    form.controls.authType.setValue('NONE');
    form.controls.headersText.setValue('{"Authorization":"***"}');
    expect(form.errors?.['maskedHeader']).toBe(true);
    form.controls.headersText.setValue('{}');
    expect(form.errors?.['maskedHeader']).toBeUndefined();
  });

  it('preserves hidden retry status codes when saving', () => {
    const form = buildJobConfigForm(legacy);
    form.controls.authType.setValue('NONE');
    form.controls.cron.setValue('* * * * *');
    form.controls.name.setValue('Changed');
    form.controls.headersText.setValue('{}');
    form.controls.bodyText.setValue('{}');
    const input = toJobConfigInput(form, legacy);
    expect(input.advanced.retry.retryOnStatusCodes).toEqual([418, 503]);
  });
});

describe('job config form defaults and URLs', () => {
  it('starts a new job on a catalog service target', () => {
    expect(buildJobConfigForm().controls.targetKind.value).toBe('SERVICE');
  });

  it('accepts a URL with a query string', () => {
    const form = buildJobConfigForm();
    form.patchValue({ targetKind: 'URL', url: 'https://example.com/run?full=1&page=2' });
    expect(form.errors?.['urlInvalid']).toBeUndefined();
  });
});

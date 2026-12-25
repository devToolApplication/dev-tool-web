import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import type {
  JobAuthInput,
  JobConfigInput,
  JobConfigRow,
  JobHttpMethod,
} from '../../../models/job-config.model';

const CODE_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;
const PATH_PATTERN = /^\/(?!\/)[^\s]*$/;
const URL_PATTERN = /^https?:\/\/[^\s/?#]+[^\s]*$/i;

export type JobConfigForm = ReturnType<typeof buildJobConfigForm>;

function parseJson(value: unknown): { valid: boolean; value: unknown } {
  try {
    return { valid: true, value: JSON.parse(String(value ?? '{}')) as unknown };
  } catch {
    return { valid: false, value: null };
  }
}

function validateForm(control: AbstractControl): ValidationErrors | null {
  const value = control.getRawValue() as Record<string, unknown>;
  const headers = parseJson(value['headersText']);
  const body = parseJson(value['bodyText']);
  const headerObject =
    typeof headers.value === 'object' &&
    headers.value !== null &&
    !Array.isArray(headers.value) &&
    Object.values(headers.value).every((item) => typeof item === 'string');
  const hasMaskedSecretHeader =
    headerObject &&
    Object.entries(headers.value as Record<string, string>).some(
      ([name, item]) =>
        item === '***' &&
        [
          'authorization',
          'cookie',
          'api-key',
          'apikey',
          'token',
          'secret',
          'password',
          'credential',
        ].some((fragment) => name.toLowerCase().includes(fragment)),
    );
  const targetKind = value['targetKind'];
  const authType = value['authType'];
  const errors = {
    ...(!headers.valid || !headerObject ? { headersJson: true } : {}),
    ...(hasMaskedSecretHeader ? { maskedHeader: true } : {}),
    ...(!body.valid ? { bodyJson: true } : {}),
    ...(targetKind === 'SERVICE' && !value['serviceCode'] ? { serviceRequired: true } : {}),
    ...(targetKind === 'SERVICE' && !PATH_PATTERN.test(String(value['path'] ?? ''))
      ? { pathInvalid: true }
      : {}),
    ...(targetKind === 'URL' && !URL_PATTERN.test(String(value['url'] ?? ''))
      ? { urlInvalid: true }
      : {}),
    ...(targetKind === 'URL' &&
    value['authNeedsChoice'] === true &&
    authType !== 'NONE' &&
    authType !== 'SECRET_REF'
      ? { legacyAuth: true }
      : {}),
    ...(authType === 'SECRET_REF' && !value['secretCode'] ? { secretRequired: true } : {}),
  };
  return Object.keys(errors).length ? errors : null;
}

export function buildJobConfigForm(initial?: JobConfigRow) {
  const serviceTarget = !initial || initial.target.kind === 'SERVICE';
  const target = initial?.target;
  const authType =
    initial?.authType === 'NONE' || initial?.authType === 'SECRET_REF'
      ? initial.authType
      : initial
        ? ''
        : 'NONE';
  return new FormGroup(
    {
      code: new FormControl(
        { value: initial?.code ?? '', disabled: !!initial },
        { nonNullable: true, validators: [Validators.required, Validators.pattern(CODE_PATTERN)] },
      ),
      name: new FormControl(initial?.name ?? '', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(255)],
      }),
      description: new FormControl(initial?.description ?? '', { nonNullable: true }),
      cron: new FormControl(initial?.cron ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      timezone: new FormControl(initial?.timezone ?? 'Asia/Ho_Chi_Minh', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      enabled: new FormControl(initial?.enabled ?? false, { nonNullable: true }),
      targetKind: new FormControl<'SERVICE' | 'URL'>(serviceTarget ? 'SERVICE' : 'URL', {
        nonNullable: true,
      }),
      serviceCode: new FormControl(
        initial?.target.kind === 'SERVICE' ? initial.target.serviceCode : '',
        { nonNullable: true },
      ),
      path: new FormControl(initial?.target.kind === 'SERVICE' ? initial.target.path : '', {
        nonNullable: true,
      }),
      url: new FormControl(initial?.target.kind === 'URL' ? initial.target.url : '', {
        nonNullable: true,
      }),
      method: new FormControl<JobHttpMethod>(target?.method ?? 'POST', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      targetTimeoutMs: new FormControl<number | null>(
        target?.timeoutMs ?? (serviceTarget ? null : 30000),
        { validators: [Validators.min(1000), Validators.max(300000)] },
      ),
      injectJobContext: new FormControl(target?.injectJobContext ?? false, { nonNullable: true }),
      headersText: new FormControl(JSON.stringify(target?.headers ?? {}, null, 2), {
        nonNullable: true,
      }),
      bodyText: new FormControl(JSON.stringify(target?.body ?? {}, null, 2), { nonNullable: true }),
      authType: new FormControl(authType, { nonNullable: true }),
      authNeedsChoice: new FormControl(!!initial && authType === ''),
      secretCode: new FormControl(initial?.secretCode ?? '', { nonNullable: true }),
      retryEnabled: new FormControl(initial?.advanced.retry.enabled ?? false, {
        nonNullable: true,
      }),
      maxAttempts: new FormControl(initial?.advanced.retry.maxAttempts ?? 1, {
        nonNullable: true,
        validators: [Validators.min(1), Validators.max(10)],
      }),
      backoffType: new FormControl<'FIXED' | 'EXPONENTIAL'>(
        initial?.advanced.retry.backoffType ?? 'FIXED',
        { nonNullable: true },
      ),
      initialDelayMs: new FormControl(initial?.advanced.retry.initialDelayMs ?? 0, {
        nonNullable: true,
        validators: [Validators.min(0)],
      }),
      maxDelayMs: new FormControl(initial?.advanced.retry.maxDelayMs ?? 0, {
        nonNullable: true,
        validators: [Validators.min(0)],
      }),
      connectTimeoutMs: new FormControl(initial?.advanced.timeout.connectTimeoutMs ?? 10000, {
        nonNullable: true,
        validators: [Validators.min(100), Validators.max(300000)],
      }),
      requestTimeoutMs: new FormControl(initial?.advanced.timeout.requestTimeoutMs ?? 30000, {
        nonNullable: true,
        validators: [Validators.min(1000), Validators.max(300000)],
      }),
      totalTimeoutMs: new FormControl(initial?.advanced.timeout.totalTimeoutMs ?? 30000, {
        nonNullable: true,
        validators: [Validators.min(1000), Validators.max(900000)],
      }),
      concurrencyPolicy: new FormControl<'ALLOW' | 'SKIP_IF_RUNNING' | 'QUEUE'>(
        initial?.advanced.concurrencyPolicy ?? 'ALLOW',
        { nonNullable: true },
      ),
      misfirePolicy: new FormControl<'SKIP' | 'RUN_ONCE' | 'RUN_ALL'>(
        initial?.advanced.misfirePolicy ?? 'RUN_ONCE',
        { nonNullable: true },
      ),
      maxRunningInstances: new FormControl(initial?.advanced.maxRunningInstances ?? 1, {
        nonNullable: true,
        validators: [Validators.min(1), Validators.max(100)],
      }),
    },
    { validators: [validateForm] },
  );
}

export function toJobConfigInput(form: JobConfigForm, loaded: JobConfigRow | null): JobConfigInput {
  const value = form.getRawValue();
  const headersResult = parseJson(value.headersText);
  const bodyResult = parseJson(value.bodyText);
  const target =
    value.targetKind === 'SERVICE'
      ? {
          kind: 'SERVICE' as const,
          serviceCode: value.serviceCode.trim(),
          path: value.path.trim(),
          method: value.method,
          headers: (headersResult.value ?? {}) as Record<string, string>,
          body: bodyResult.value,
          timeoutMs: value.targetTimeoutMs,
          injectJobContext: value.injectJobContext,
        }
      : {
          kind: 'URL' as const,
          url: value.url.trim(),
          method: value.method,
          headers: (headersResult.value ?? {}) as Record<string, string>,
          body: bodyResult.value,
          timeoutMs: value.targetTimeoutMs ?? 30000,
          injectJobContext: value.injectJobContext,
        };
  const auth: JobAuthInput | null =
    value.authType === 'SECRET_REF'
      ? { type: 'SECRET_REF', secretCode: value.secretCode }
      : value.authType === 'NONE'
        ? { type: 'NONE' }
        : null;
  return {
    code: value.code,
    name: value.name.trim(),
    description: value.description,
    cron: value.cron.trim(),
    timezone: value.timezone,
    enabled: value.enabled,
    target,
    secretCode: auth?.type === 'SECRET_REF' ? auth.secretCode : null,
    auth,
    advanced: {
      retry: {
        enabled: value.retryEnabled,
        maxAttempts: value.maxAttempts,
        backoffType: value.backoffType,
        initialDelayMs: value.initialDelayMs,
        maxDelayMs: value.maxDelayMs,
        retryOnStatusCodes: loaded?.advanced.retry.retryOnStatusCodes ?? [
          408, 429, 500, 502, 503, 504,
        ],
      },
      timeout: {
        connectTimeoutMs: value.connectTimeoutMs,
        requestTimeoutMs: value.requestTimeoutMs,
        totalTimeoutMs: value.totalTimeoutMs,
      },
      concurrencyPolicy: value.concurrencyPolicy,
      misfirePolicy: value.misfirePolicy,
      maxRunningInstances: value.maxRunningInstances,
    },
  };
}

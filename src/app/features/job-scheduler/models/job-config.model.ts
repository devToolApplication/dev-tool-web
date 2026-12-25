export type JobHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type JobRunStatus =
  'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'SKIPPED' | 'TIMEOUT' | 'CANCELED';
export type JobTriggerType = 'SCHEDULED' | 'MANUAL';
export type JobAuthType = 'NONE' | 'SECRET_REF' | string;

export interface JobRetry {
  readonly enabled: boolean;
  readonly maxAttempts: number;
  readonly backoffType: 'FIXED' | 'EXPONENTIAL';
  readonly initialDelayMs: number;
  readonly maxDelayMs: number;
  readonly retryOnStatusCodes: readonly number[];
}

export interface JobTimeout {
  readonly connectTimeoutMs: number;
  readonly requestTimeoutMs: number;
  readonly totalTimeoutMs: number;
}

export interface ServiceJobTarget {
  readonly kind: 'SERVICE';
  readonly serviceCode: string;
  readonly path: string;
  readonly method: JobHttpMethod;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
  readonly timeoutMs: number | null;
  readonly injectJobContext: boolean;
}

export interface UrlJobTarget {
  readonly kind: 'URL';
  readonly method: JobHttpMethod;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
  readonly timeoutMs: number;
  readonly injectJobContext: boolean;
}

export type JobTarget = ServiceJobTarget | UrlJobTarget;
export type JobAuthInput =
  { readonly type: 'NONE' } | { readonly type: 'SECRET_REF'; readonly secretCode: string };

export interface JobAdvancedConfig {
  readonly retry: JobRetry;
  readonly timeout: JobTimeout;
  readonly concurrencyPolicy: 'ALLOW' | 'SKIP_IF_RUNNING' | 'QUEUE';
  readonly misfirePolicy: 'SKIP' | 'RUN_ONCE' | 'RUN_ALL';
  readonly maxRunningInstances: number;
}

export interface JobConfigRow {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly cron: string;
  readonly timezone: string;
  readonly enabled: boolean;
  readonly target: JobTarget;
  readonly authType: JobAuthType;
  readonly secretCode: string | null;
  readonly lastStatus: JobRunStatus | null;
  readonly lastRunAt: string | null;
  readonly advanced: JobAdvancedConfig;
}

export interface JobConfigInput extends Omit<
  JobConfigRow,
  'authType' | 'lastStatus' | 'lastRunAt'
> {
  readonly auth: JobAuthInput | null;
}

export interface JobRunRow {
  readonly id: string;
  readonly triggerType: JobTriggerType;
  readonly status: JobRunStatus;
  readonly startedAt: string;
  readonly durationMs: number | null;
  readonly httpStatus: number | null;
  readonly error: string | null;
}

export interface JobConfigSearchCriteria {
  readonly page: number;
  readonly size: number;
  readonly keyword?: string | null;
  readonly enabled?: boolean | null;
  readonly lastStatus?: 'SUCCESS' | 'FAILED' | 'SKIPPED' | null;
}

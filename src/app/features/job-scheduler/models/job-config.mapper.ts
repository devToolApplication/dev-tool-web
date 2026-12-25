import type {
  JobConfigInput,
  JobConfigRow,
  JobHttpMethod,
  JobRunRow,
  JobRunStatus,
  JobTarget,
  JobTriggerType,
} from './job-config.model';

type Dto = Record<string, unknown>;
const dto = (value: unknown): Dto =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Dto) : {};
const text = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;
const number = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const boolean = (value: unknown, fallback = false): boolean =>
  typeof value === 'boolean' ? value : fallback;
const object = (value: unknown): Record<string, string> => {
  const entries = Object.entries(dto(value)).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return Object.fromEntries(entries);
};
const methods: readonly JobHttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const methodOf = (value: unknown): JobHttpMethod =>
  methods.includes(value as JobHttpMethod) ? (value as JobHttpMethod) : 'POST';

const DEFAULT_RETRY = {
  enabled: false,
  maxAttempts: 1,
  backoffType: 'FIXED' as const,
  initialDelayMs: 0,
  maxDelayMs: 0,
  retryOnStatusCodes: [408, 429, 500, 502, 503, 504],
};
const DEFAULT_TIMEOUT = { connectTimeoutMs: 10000, requestTimeoutMs: 30000, totalTimeoutMs: 30000 };

function mapTarget(value: unknown): JobTarget {
  const source = dto(value);
  const common = {
    method: methodOf(source['method']),
    headers: object(source['headers']),
    body: source['body'] ?? {},
    injectJobContext: boolean(source['injectJobContext']),
  };
  if (source['kind'] === 'SERVICE') {
    const timeoutMs = typeof source['timeoutMs'] === 'number' ? source['timeoutMs'] : null;
    return {
      kind: 'SERVICE',
      serviceCode: text(source['serviceCode']),
      path: text(source['path']),
      ...common,
      timeoutMs,
    };
  }
  return {
    kind: 'URL',
    url: text(source['url']),
    ...common,
    timeoutMs: number(source['timeoutMs'], 30000),
  };
}

export function toJobConfigRow(value: unknown): JobConfigRow {
  const source = dto(value);
  const auth = dto(source['auth']);
  const retry = dto(source['retry']);
  const timeout = dto(source['timeout']);
  const status = source['lastStatus'];
  const secretCode = auth['type'] === 'SECRET_REF' ? text(auth['secretCode']) || null : null;
  return {
    code: text(source['code']),
    name: text(source['name']),
    description: text(source['description']),
    cron: text(source['cron']),
    timezone: text(source['timezone'], 'Asia/Ho_Chi_Minh'),
    enabled: boolean(source['enabled']),
    target: mapTarget(source['target']),
    authType: text(auth['type'], 'NONE'),
    secretCode,
    lastStatus: typeof status === 'string' ? (status as JobRunStatus) : null,
    lastRunAt:
      typeof source['lastRunAt'] === 'string'
        ? source['lastRunAt']
        : source['lastRunAt'] instanceof Date
          ? source['lastRunAt'].toISOString()
          : null,
    advanced: {
      retry: {
        enabled: boolean(retry['enabled'], DEFAULT_RETRY.enabled),
        maxAttempts: number(retry['maxAttempts'], DEFAULT_RETRY.maxAttempts),
        backoffType: retry['backoffType'] === 'EXPONENTIAL' ? 'EXPONENTIAL' : 'FIXED',
        initialDelayMs: number(retry['initialDelayMs'], DEFAULT_RETRY.initialDelayMs),
        maxDelayMs: number(retry['maxDelayMs'], DEFAULT_RETRY.maxDelayMs),
        retryOnStatusCodes: Array.isArray(retry['retryOnStatusCodes'])
          ? retry['retryOnStatusCodes'].filter((code): code is number => typeof code === 'number')
          : [...DEFAULT_RETRY.retryOnStatusCodes],
      },
      timeout: {
        connectTimeoutMs: number(timeout['connectTimeoutMs'], DEFAULT_TIMEOUT.connectTimeoutMs),
        requestTimeoutMs: number(timeout['requestTimeoutMs'], DEFAULT_TIMEOUT.requestTimeoutMs),
        totalTimeoutMs: number(timeout['totalTimeoutMs'], DEFAULT_TIMEOUT.totalTimeoutMs),
      },
      concurrencyPolicy:
        source['concurrencyPolicy'] === 'SKIP_IF_RUNNING' || source['concurrencyPolicy'] === 'QUEUE'
          ? source['concurrencyPolicy']
          : 'ALLOW',
      misfirePolicy:
        source['misfirePolicy'] === 'SKIP' || source['misfirePolicy'] === 'RUN_ALL'
          ? source['misfirePolicy']
          : 'RUN_ONCE',
      maxRunningInstances: number(source['maxRunningInstances'], 1),
    },
  };
}

export function toJobConfigBody(input: JobConfigInput): Dto {
  const target: Dto = { ...input.target };
  if (input.target.kind === 'SERVICE' && input.target.timeoutMs === null)
    delete target['timeoutMs'];
  const body: Dto = {
    code: input.code,
    name: input.name,
    description: input.description,
    cron: input.cron,
    timezone: input.timezone,
    enabled: input.enabled,
    target,
    retry: input.advanced.retry,
    timeout: input.advanced.timeout,
    concurrencyPolicy: input.advanced.concurrencyPolicy,
    misfirePolicy: input.advanced.misfirePolicy,
    maxRunningInstances: input.advanced.maxRunningInstances,
  };
  if (input.target.kind === 'URL' && input.auth) body['auth'] = input.auth;
  return body;
}

export function toJobRunRow(value: unknown): JobRunRow {
  const source = dto(value);
  const response = dto(source['response']);
  const error = dto(source['error']);
  return {
    id: text(source['runId'], text(source['id'])),
    triggerType: source['triggerType'] === 'MANUAL' ? 'MANUAL' : ('SCHEDULED' as JobTriggerType),
    status: text(source['status'], 'PENDING') as JobRunStatus,
    startedAt: text(source['startedAt']),
    durationMs: typeof source['durationMs'] === 'number' ? source['durationMs'] : null,
    httpStatus:
      typeof response['status'] === 'number'
        ? response['status']
        : typeof error['status'] === 'number'
          ? error['status']
          : null,
    error: text(error['message']) || null,
  };
}

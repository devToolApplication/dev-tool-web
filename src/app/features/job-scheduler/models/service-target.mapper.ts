import type {
  ServiceAuthType,
  ServiceCheckResult,
  ServiceTargetInput,
  ServiceTargetOption,
  ServiceTargetRow,
} from './service-target.model';

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {});
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_HEALTH_PATH = '/actuator/health';

function headers(v: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(dto(v)).filter((e): e is [string, string] => typeof e[1] === 'string'));
}

/** Chuyển `ServiceTarget` của BE sang dòng hiển thị; không ném lỗi khi thiếu trường. */
export function toServiceTargetRow(raw: unknown): ServiceTargetRow {
  const d = dto(raw);
  const auth = dto(d['auth']);
  const authType: ServiceAuthType = auth['type'] === 'SECRET_REF' ? 'SECRET_REF' : 'NONE';
  return {
    code: str(d['code']),
    name: str(d['name']),
    description: str(d['description']),
    baseUrl: str(d['baseUrl']),
    authType,
    secretCode: authType === 'SECRET_REF' ? strOrNull(auth['secretCode']) : null,
    enabled: d['enabled'] !== false,
    defaultTimeoutMs: num(d['defaultTimeoutMs'], DEFAULT_TIMEOUT_MS),
    defaultHeaders: headers(d['defaultHeaders']),
    healthPath: str(d['healthPath'], DEFAULT_HEALTH_PATH),
    jobCount: typeof d['jobCount'] === 'number' ? d['jobCount'] : null,
  };
}

export function toServiceCheckResult(raw: unknown): ServiceCheckResult {
  const d = dto(raw);
  return {
    ok: d['ok'] === true,
    status: typeof d['status'] === 'number' ? d['status'] : null,
    latencyMs: num(d['latencyMs'], 0),
    error: strOrNull(d['error']),
  };
}

export function toServiceTargetOption(raw: unknown): ServiceTargetOption {
  const d = dto(raw);
  return { code: str(d['code']), name: str(d['name']), enabled: d['enabled'] !== false };
}

/** Body gửi BE; `NONE` không kèm `secretCode`. */
export type ServiceTargetBody = Omit<ServiceTargetInput, 'auth'> & { auth: { type: ServiceAuthType; secretCode?: string } };

export function toServiceTargetBody(input: ServiceTargetInput): ServiceTargetBody {
  return {
    code: input.code,
    name: input.name,
    description: input.description,
    baseUrl: input.baseUrl,
    defaultTimeoutMs: input.defaultTimeoutMs,
    defaultHeaders: input.defaultHeaders,
    healthPath: input.healthPath,
    auth: input.auth.type === 'SECRET_REF' ? { type: 'SECRET_REF', secretCode: input.auth.secretCode } : { type: 'NONE' },
    enabled: input.enabled,
  };
}

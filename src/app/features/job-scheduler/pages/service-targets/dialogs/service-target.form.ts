import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import type { ServiceTargetInput, ServiceTargetRow } from '../../../models/service-target.model';

export const CODE_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;
export const BASE_URL_PATTERN = /^https?:\/\/[^\s/?#]+[^\s?#]*$/i;
export const TIMEOUT_MIN_MS = 1000;
export const TIMEOUT_MAX_MS = 300000;

export interface ServiceTargetFormValue {
  code: string;
  name: string;
  description: string;
  baseUrl: string;
  authType: string;
  secretCode: string | null;
  defaultTimeoutMs: number | null;
  healthPath: string;
  headersText: string;
  enabled: boolean;
}

export type ServiceTargetForm = ReturnType<typeof buildServiceTargetForm>;

const healthPath = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '');
  return v.startsWith('/') && !v.startsWith('//') ? null : { path: true };
};

const secretRequired = (group: AbstractControl): ValidationErrors | null => {
  const v = group.value as Partial<ServiceTargetFormValue>;
  return v.authType === 'SECRET_REF' && !v.secretCode ? { secretRequired: true } : null;
};

function headersToText(headers: Readonly<Record<string, string>>): string {
  return Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\n');
}

/** Form tạo/sửa service. Có `initial` là chế độ sửa: `code` bị khoá. */
export function buildServiceTargetForm(initial?: ServiceTargetRow) {
  const nn = <T>(value: T, validators: ((c: AbstractControl) => ValidationErrors | null)[] = []) =>
    new FormControl<T>(value, { nonNullable: true, validators });
  const form = new FormGroup(
    {
      code: nn(initial?.code ?? '', [Validators.required, Validators.pattern(CODE_PATTERN)]),
      name: nn(initial?.name ?? '', [Validators.required, Validators.maxLength(255)]),
      description: nn(initial?.description ?? '', [Validators.maxLength(1000)]),
      baseUrl: nn(initial?.baseUrl ?? '', [Validators.required, Validators.pattern(BASE_URL_PATTERN)]),
      authType: nn<string>(initial?.authType ?? 'NONE'),
      secretCode: new FormControl<string | null>(initial?.secretCode ?? null),
      defaultTimeoutMs: new FormControl<number | null>(initial?.defaultTimeoutMs ?? 30000, [Validators.required, Validators.min(TIMEOUT_MIN_MS), Validators.max(TIMEOUT_MAX_MS)]),
      healthPath: nn(initial?.healthPath ?? '/actuator/health', [Validators.required, healthPath]),
      headersText: nn(initial ? headersToText(initial.defaultHeaders) : ''),
      enabled: nn(initial?.enabled ?? true),
    },
    { validators: [secretRequired] },
  );
  if (initial) form.controls.code.disable();
  return form;
}

/** Mỗi dòng `Tên: giá trị`; dòng trống hoặc thiếu dấu hai chấm bị bỏ qua. */
export function parseHeaderLines(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i <= 0) continue;
    const name = line.slice(0, i).trim();
    if (name) out[name] = line.slice(i + 1).trim();
  }
  return out;
}

export function toServiceTargetInput(v: ServiceTargetFormValue): ServiceTargetInput {
  return {
    code: v.code.trim(),
    name: v.name.trim(),
    description: v.description.trim(),
    baseUrl: v.baseUrl.trim().replace(/\/+$/, ''),
    defaultTimeoutMs: v.defaultTimeoutMs ?? 30000,
    defaultHeaders: parseHeaderLines(v.headersText),
    healthPath: v.healthPath.trim(),
    auth: v.authType === 'SECRET_REF' && v.secretCode ? { type: 'SECRET_REF', secretCode: v.secretCode } : { type: 'NONE' },
    enabled: v.enabled,
  };
}

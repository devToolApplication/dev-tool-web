import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import type {
  MetadataType,
  Storage,
  StorageMetadata,
  StorageRequest,
} from '../../models/storage.model';

/** Cấu hình Pinata Files API v3, điền sẵn khi tạo kho mới. */
const PINATA_API = { domain: 'https://uploads.pinata.cloud', path: 'v3/files' };
const PINATA_DEFAULTS: readonly StorageMetadata[] = [
  { key: 'JWT', type: 'SECRET', value: '' },
  { key: 'WEB_VIEW_URL', type: 'CONFIG', value: '' },
];

export const METADATA_TYPES: readonly MetadataType[] = [
  'CONFIG',
  'RAW_TEXT',
  'SECRET',
  'BASIC_AUTH',
  'KEYCLOAK_AUTH',
];

export function hasAdvancedConfig(type: MetadataType): boolean {
  return type === 'BASIC_AUTH' || type === 'KEYCLOAK_AUTH';
}

const text = (value: string, required = false) =>
  new FormControl<string>(value, {
    nonNullable: true,
    validators: required ? [Validators.required] : [],
  });

const AUTH_FIELDS = {
  BASIC_AUTH: ['username', 'passwordSecretId'],
  KEYCLOAK_AUTH: [
    'tokenUrl',
    'clientId',
    'clientSecretId',
    'grantType',
    'scope',
    'username',
    'passwordSecretId',
  ],
} as const;

export const GRANT_TYPES = ['client_credentials', 'password'] as const;

function buildAuth(config: Record<string, unknown>) {
  const field = (name: string) => text(String(config[name] ?? ''));
  return new FormGroup({
    username: field('username'),
    passwordSecretId: field('passwordSecretId'),
    tokenUrl: field('tokenUrl'),
    clientId: field('clientId'),
    clientSecretId: field('clientSecretId'),
    grantType: field('grantType'),
    scope: field('scope'),
  });
}

export function buildMetadataRow(row: StorageMetadata = { key: '', type: 'CONFIG', value: '' }) {
  return new FormGroup({
    key: text(row.key, true),
    type: new FormControl<MetadataType>(row.type, { nonNullable: true }),
    value: text(row.value ?? ''),
    config: new FormControl<Record<string, unknown> | null>(row.config ?? null),
    auth: buildAuth(row.config ?? {}),
    stored: new FormControl<boolean>(row.hasValue === true, { nonNullable: true }),
  });
}

export function buildStorageForm(initial: Storage | null) {
  const rows = initial ? (initial.metadata ?? []) : PINATA_DEFAULTS;
  return new FormGroup({
    name: text(initial?.name ?? '', true),
    description: text(initial?.description ?? ''),
    apiDomain: text(initial ? (initial.apiDomain ?? '') : PINATA_API.domain, true),
    apiPath: text(initial ? (initial.apiPath ?? '') : PINATA_API.path, true),
    active: new FormControl<boolean>(initial ? initial.status === 'ACTIVE' : true, {
      nonNullable: true,
    }),
    defaultActive: new FormControl<boolean>(initial?.defaultActive === true, { nonNullable: true }),
    metadata: new FormArray(rows.map((row) => buildMetadataRow(row))),
  });
}

export type StorageForm = ReturnType<typeof buildStorageForm>;

/** `create`: loại kho chỉ gửi lúc tạo, sau đó không đổi được. */
export function toStorageRequest(form: StorageForm, create: boolean): StorageRequest {
  const value = form.getRawValue();
  return {
    name: value.name.trim(),
    description: value.description.trim(),
    apiDomain: value.apiDomain.trim(),
    apiPath: value.apiPath.trim(),
    status: value.active ? 'ACTIVE' : 'INACTIVE',
    defaultActive: value.defaultActive,
    ...(create ? { storageType: 'PINATA' as const } : {}),
    metadata: value.metadata.map((row) => {
      const key = row.key.trim();
      return row.type === 'BASIC_AUTH' || row.type === 'KEYCLOAK_AUTH'
        ? { key, type: row.type, config: authConfig(row.config, row.auth, AUTH_FIELDS[row.type]) }
        : { key, type: row.type, value: row.value.trim() };
    }),
  };
}

/** Ô trống nghĩa là bỏ trường đó; trường form không có (bí mật) giữ như đã nhận. */
function authConfig<K extends string>(
  config: Record<string, unknown> | null,
  auth: Record<K, string>,
  fields: readonly K[],
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...config };
  for (const field of fields) {
    const value = auth[field].trim();
    if (value) {
      result[field] = value;
    } else {
      delete result[field];
    }
  }
  return result;
}

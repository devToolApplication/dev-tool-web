import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import type {
  MetadataType,
  Storage,
  StorageMetadata,
  StorageRequest,
} from '../../models/storage.model';

/** Ba khoá Pinata cần có, điền sẵn khi tạo kho mới. */
const PINATA_DEFAULTS: readonly StorageMetadata[] = [
  { key: 'API_KEY', type: 'SECRET', value: '' },
  { key: 'SECRET_API_KEY', type: 'SECRET', value: '' },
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

export function buildMetadataRow(row: StorageMetadata = { key: '', type: 'CONFIG', value: '' }) {
  return new FormGroup({
    key: text(row.key, true),
    type: new FormControl<MetadataType>(row.type, { nonNullable: true }),
    value: text(row.value ?? ''),
    config: new FormControl<Record<string, unknown> | null>(row.config ?? null),
  });
}

export function buildStorageForm(initial: Storage | null) {
  const rows = initial ? (initial.metadata ?? []) : PINATA_DEFAULTS;
  return new FormGroup({
    name: text(initial?.name ?? '', true),
    description: text(initial?.description ?? ''),
    apiDomain: text(initial?.apiDomain ?? '', true),
    apiPath: text(initial?.apiPath ?? '', true),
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
    metadata: value.metadata.map((row) =>
      hasAdvancedConfig(row.type)
        ? { key: row.key.trim(), type: row.type, config: row.config }
        : { key: row.key.trim(), type: row.type, value: row.value.trim() },
    ),
  };
}

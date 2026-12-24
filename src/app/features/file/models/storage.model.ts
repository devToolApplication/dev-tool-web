export type ActiveStatus = 'ACTIVE' | 'INACTIVE';
export type StorageType = 'PINATA';
export type MetadataType = 'CONFIG' | 'SECRET' | 'RAW_TEXT' | 'BASIC_AUTH' | 'KEYCLOAK_AUTH';

export interface StorageMetadata {
  key: string;
  type: MetadataType;
  value?: string | null;
  /** Dòng key đã lưu giá trị mà BE không trả ra. */
  hasValue?: boolean;
  /** Cấu hình của BASIC_AUTH, KEYCLOAK_AUTH: trường bí mật BE không trả ra. */
  config?: Record<string, unknown> | null;
}

export interface Storage {
  id: string;
  name: string;
  description?: string | null;
  storageType: StorageType;
  defaultActive?: boolean | null;
  status: ActiveStatus;
  apiDomain?: string | null;
  apiPath?: string | null;
  metadata?: StorageMetadata[] | null;
}

export type StorageRequest = Omit<Storage, 'id' | 'storageType'> & { storageType?: StorageType };

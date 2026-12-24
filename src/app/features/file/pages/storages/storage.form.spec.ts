import { describe, expect, it } from 'vitest';
import type { Storage } from '../../models/storage.model';
import { buildStorageForm, toStorageRequest } from './storage.form';

describe('storage form', () => {
  it('kho mới điền sẵn ba khoá Pinata và gửi loại kho', () => {
    const request = toStorageRequest(buildStorageForm(null), true);
    expect(request.metadata?.map((m) => m.key)).toEqual([
      'API_KEY',
      'SECRET_API_KEY',
      'WEB_VIEW_URL',
    ]);
    expect(request.storageType).toBe('PINATA');
  });

  it('sửa kho không gửi loại và giữ nguyên cấu hình đăng nhập', () => {
    const storage: Storage = {
      id: '1',
      name: ' A ',
      storageType: 'PINATA',
      status: 'INACTIVE',
      apiDomain: 'x',
      apiPath: 'y',
      metadata: [
        { key: 'AUTH', type: 'BASIC_AUTH', config: { username: 'u', passwordSecretId: 's' } },
      ],
    };
    const request = toStorageRequest(buildStorageForm(storage), false);
    expect(request).not.toHaveProperty('storageType');
    expect(request).toMatchObject({ name: 'A', status: 'INACTIVE' });
    expect(request.metadata).toEqual([
      { key: 'AUTH', type: 'BASIC_AUTH', config: { username: 'u', passwordSecretId: 's' } },
    ]);
  });
});

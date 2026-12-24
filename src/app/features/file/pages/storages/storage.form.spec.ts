import { describe, expect, it } from 'vitest';
import type { Storage } from '../../models/storage.model';
import { buildMetadataRow, buildStorageForm, toStorageRequest } from './storage.form';

describe('storage form', () => {
  it('kho mới điền sẵn cấu hình Pinata v3 và gửi loại kho', () => {
    const request = toStorageRequest(buildStorageForm(null), true);
    expect(request.metadata?.map((m) => m.key)).toEqual(['JWT', 'WEB_VIEW_URL']);
    expect(request).toMatchObject({ apiDomain: 'https://uploads.pinata.cloud', apiPath: 'v3/files' });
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

  it('cấu hình đăng nhập nhập được trên form; ô trống không gửi', () => {
    const form = buildStorageForm(null);
    form.controls.metadata.push(buildMetadataRow({ key: 'AUTH', type: 'KEYCLOAK_AUTH' }));
    const auth = form.controls.metadata.at(2).controls.auth;
    auth.patchValue({ tokenUrl: ' https://kc/token ', clientId: 'web', clientSecretId: 's1' });
    expect(toStorageRequest(form, true).metadata?.[2]).toEqual({
      key: 'AUTH',
      type: 'KEYCLOAK_AUTH',
      config: { tokenUrl: 'https://kc/token', clientId: 'web', clientSecretId: 's1' },
    });
  });

  it('xoá trắng một ô cấu hình thì bỏ khỏi config', () => {
    const storage: Storage = {
      id: '1',
      name: 'A',
      storageType: 'PINATA',
      status: 'ACTIVE',
      apiDomain: 'x',
      apiPath: 'y',
      metadata: [
        {
          key: 'AUTH',
          type: 'KEYCLOAK_AUTH',
          config: { tokenUrl: 't', clientId: 'c', scope: 's' },
        },
      ],
    };
    const form = buildStorageForm(storage);
    form.controls.metadata.at(0).controls.auth.controls.scope.setValue('');
    expect(toStorageRequest(form, false).metadata?.[0]?.config).toEqual({
      tokenUrl: 't',
      clientId: 'c',
    });
  });
});

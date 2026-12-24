import { describe, expect, it } from 'vitest';
import { fileRoutes } from './file.routes';

describe('file routes', () => {
  it('mở /file là tới danh sách file', () => {
    expect(fileRoutes[0]).toMatchObject({ path: '', redirectTo: 'files' });
  });

  it('secret chỉ người được ghi mới vào được', () => {
    const permissions = Object.fromEntries(
      fileRoutes.slice(1).map((r) => [r.path, r.data?.['permissions']]),
    );
    expect(permissions).toEqual({
      files: ['FILE_READ'],
      storages: ['FILE_READ'],
      secrets: ['FILE_WRITE'],
    });
  });
});

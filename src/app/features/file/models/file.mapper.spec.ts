import { describe, expect, it } from 'vitest';
import { toStoredFile } from './file.mapper';

describe('toStoredFile', () => {
  it('giữ null khi BE không trả dung lượng, loại, ngày', () => {
    const file = toStoredFile({ id: '1', storageId: 's', fileName: 'a.txt', createdAt: 'sai' });
    expect(file).toEqual({
      id: '1',
      storageId: 's',
      name: 'a.txt',
      mimeType: null,
      size: null,
      createdAt: null,
    });
  });

  it('dung lượng 0 vẫn là 0', () => {
    expect(toStoredFile({ id: '1', storageId: 's', fileName: 'a', size: 0 }).size).toBe(0);
  });
});

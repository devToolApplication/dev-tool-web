import { describe, expect, it } from 'vitest';
import { checkJsonSyntax } from './json-config-editor.component';

describe('checkJsonSyntax', () => {
  it('văn bản chưa có (undefined/null) thì không báo lỗi thay vì ném TypeError', () => {
    expect(checkJsonSyntax(undefined)).toBeNull();
    expect(checkJsonSyntax(null)).toBeNull();
  });

  it('JSON hợp lệ trả null, JSON hỏng trả vị trí lỗi', () => {
    expect(checkJsonSyntax('{"a":1}')).toBeNull();
    expect(checkJsonSyntax('{"a":}')?.line).toBe(1);
  });
});

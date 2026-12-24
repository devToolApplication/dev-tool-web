import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { fileErrorMessage } from './file-error';

const failure = (errorCode: string, errorMessage: string) =>
  new HttpErrorResponse({ error: { errorCode, errorMessage }, status: 400 });
const t = (key: string) => `[${key}]`;

describe('fileErrorMessage', () => {
  it('mã lỗi đã biết đổi sang key i18n', () => {
    expect(fileErrorMessage(failure('FILE_02', 'Upload storage not found'), t)).toBe(
      '[file.error.FILE_02]',
    );
  });

  it('lỗi gắn với một dòng cấu hình thì kèm tên khoá', () => {
    const error = failure('FILE_11', 'Secret metadata has no secret selected: API_KEY');
    expect(fileErrorMessage(error, t)).toBe('[file.error.FILE_11] (API_KEY)');
  });

  it('mã lạ giữ thông báo của BE; không có gì thì null', () => {
    expect(fileErrorMessage(failure('XYZ', 'boom'), t)).toBe('boom');
    expect(fileErrorMessage(new Error('x'), t)).toBeNull();
  });
});

import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { toValidationIssues } from './validation.mapper';

describe('toValidationIssues', () => {
  it('lấy errors từ HttpErrorResponse 400', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: {
        errorCode: 'TRADE_BOT_SETUP_VALIDATION_FAILED',
        data: { errors: [{ field: 'rule.rule.kind', code: 'PARAM_INVALID', message: 'Unknown rule kind' }] },
      },
    });
    expect(toValidationIssues(err)).toEqual([{ field: 'rule.rule.kind', message: 'Unknown rule kind', code: 'PARAM_INVALID' }]);
  });

  it('lỗi không có data.errors trả mảng rỗng', () => {
    expect(toValidationIssues(new HttpErrorResponse({ status: 500, error: { errorCode: 'X' } }))).toEqual([]);
    expect(toValidationIssues(new Error('boom'))).toEqual([]);
    expect(toValidationIssues(null)).toEqual([]);
  });

  it('bỏ phần tử thiếu field hoặc message', () => {
    const err = { error: { data: { errors: [{ field: 'a' }, { field: 'b', message: 'm' }] } } };
    expect(toValidationIssues(err)).toEqual([{ field: 'b', message: 'm' }]);
  });
});

import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { ApiEnvelopeError, extractErrorCode, extractErrorMessage, unwrapData } from './error-message';
import { toHttpParams } from './http-params';

describe('toHttpParams', () => {
  it('bỏ null/rỗng, mảng thành nhiều giá trị, Date thành ISO', () => {
    const p = toHttpParams({ a: 1, b: null, c: '', d: ['x', 'y'], e: undefined });
    expect(p.toString()).toBe('a=1&d=x&d=y');
    expect(toHttpParams({ t: new Date('2026-01-01T00:00:00Z') }).get('t')).toBe(
      '2026-01-01T00:00:00.000Z',
    );
  });
});

describe('unwrapData', () => {
  it('trả data khi thành công', () => {
    expect(unwrapData({ status: 200, data: { x: 1 } })).toEqual({ x: 1 });
  });
  it('ném ApiEnvelopeError giữ data khi có errorCode', () => {
    try {
      unwrapData({
        status: 409,
        errorCode: 'AI_JOB_ALREADY_RUNNING',
        errorMessage: 'm',
        data: { jobId: 'j1' },
      });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ApiEnvelopeError);
      expect((e as ApiEnvelopeError<{ jobId: string }>).data?.jobId).toBe('j1');
      expect(extractErrorCode(e)).toBe('AI_JOB_ALREADY_RUNNING');
    }
  });
  it('ném khi thiếu data', () => {
    expect(() => unwrapData({ status: 200 } as never)).toThrow(ApiEnvelopeError);
  });
});

describe('extractErrorMessage', () => {
  it('lấy errorMessage của HttpErrorResponse', () => {
    expect(
      extractErrorMessage(new HttpErrorResponse({ error: { errorMessage: 'Không đủ quyền' } })),
    ).toBe('Không đủ quyền');
  });
  it('trả null với giá trị lạ', () => {
    expect(extractErrorMessage('x')).toBeNull();
    expect(extractErrorMessage(new HttpErrorResponse({ error: 'text' }))).toBeNull();
  });
});

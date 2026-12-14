import { describe, expect, it } from 'vitest';
import { toServiceCheckResult, toServiceTargetRow, toServiceTargetBody } from './service-target.mapper';

describe('toServiceTargetRow', () => {
  it('đọc ServiceTarget của BE, kể cả xác thực SECRET_REF', () => {
    const row = toServiceTargetRow({
      code: 'trade-bot',
      name: 'Trade bot',
      description: 'Bot giao dịch',
      baseUrl: 'http://trade-bot:8080/ctx',
      defaultTimeoutMs: 45000,
      defaultHeaders: { 'X-A': '1' },
      healthPath: '/actuator/health',
      auth: { type: 'SECRET_REF', secretCode: 'svc-token' },
      enabled: false,
    });
    expect(row).toMatchObject({
      code: 'trade-bot',
      baseUrl: 'http://trade-bot:8080/ctx',
      authType: 'SECRET_REF',
      secretCode: 'svc-token',
      enabled: false,
      defaultTimeoutMs: 45000,
      defaultHeaders: { 'X-A': '1' },
    });
  });

  it('thiếu trường vẫn không ném lỗi và dùng mặc định của BE', () => {
    expect(toServiceTargetRow({})).toEqual({
      code: '',
      name: '',
      description: '',
      baseUrl: '',
      authType: 'NONE',
      secretCode: null,
      enabled: true,
      defaultTimeoutMs: 30000,
      defaultHeaders: {},
      healthPath: '/actuator/health',
      jobCount: null,
    });
  });

  it('chỉ giữ header có giá trị chuỗi', () => {
    expect(toServiceTargetRow({ defaultHeaders: { ok: 'x', bad: 1 } }).defaultHeaders).toEqual({ ok: 'x' });
  });
});

describe('toServiceCheckResult', () => {
  it('đọc kết quả kiểm tra', () => {
    expect(toServiceCheckResult({ ok: false, status: 403, latencyMs: 12, error: 'HTTP 403' })).toEqual({ ok: false, status: 403, latencyMs: 12, error: 'HTTP 403' });
  });

  it('thiếu dữ liệu coi như không ok', () => {
    expect(toServiceCheckResult(null)).toEqual({ ok: false, status: null, latencyMs: 0, error: null });
  });
});

describe('toServiceTargetBody', () => {
  it('SECRET_REF gửi secretCode, NONE thì không', () => {
    const base = { code: 'a', name: 'A', description: '', baseUrl: 'http://a', defaultTimeoutMs: 30000, defaultHeaders: {}, healthPath: '/h', enabled: true };
    expect(toServiceTargetBody({ ...base, auth: { type: 'SECRET_REF', secretCode: 's' } }).auth).toEqual({ type: 'SECRET_REF', secretCode: 's' });
    expect(toServiceTargetBody({ ...base, auth: { type: 'NONE' } }).auth).toEqual({ type: 'NONE' });
  });
});

import { describe, expect, it } from 'vitest';
import type { ServiceTargetRow } from '../../../models/service-target.model';
import { buildServiceTargetForm, parseHeaderLines, toServiceTargetInput } from './service-target.form';

const valid = {
  code: 'trade-bot', name: 'Trade bot', description: '', baseUrl: 'http://trade-bot:8080', authType: 'NONE', secretCode: null,
  defaultTimeoutMs: 30000, healthPath: '/actuator/health', headersText: '', enabled: true,
};

const row: ServiceTargetRow = {
  code: 'trade-bot', name: 'Trade bot', description: 'd', baseUrl: 'http://trade-bot:8080/ctx', authType: 'SECRET_REF', secretCode: 's1',
  enabled: false, defaultTimeoutMs: 45000, defaultHeaders: { 'X-A': '1' }, healthPath: '/h', jobCount: null,
};

describe('buildServiceTargetForm', () => {
  it('giá trị hợp lệ thì form hợp lệ', () => {
    const form = buildServiceTargetForm();
    form.patchValue(valid);
    expect(form.valid).toBe(true);
  });

  it.each(['', 'có dấu', 'a b', 'a'.repeat(101)])('code %j không hợp lệ', (code) => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, code });
    expect(form.controls.code.invalid).toBe(true);
  });

  it.each(['trade-bot.mcrs', 'ftp://x', 'localhost:8080', 'http://', ''])('baseUrl %j không hợp lệ', (baseUrl) => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, baseUrl });
    expect(form.controls.baseUrl.invalid).toBe(true);
  });

  it('chấp nhận http và https', () => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, baseUrl: 'https://svc.example.com/ctx' });
    expect(form.controls.baseUrl.valid).toBe(true);
  });

  it.each([999, 300001, null])('timeout %j ngoài 1000–300000 không hợp lệ', (defaultTimeoutMs) => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, defaultTimeoutMs });
    expect(form.controls.defaultTimeoutMs.invalid).toBe(true);
  });

  it('healthPath phải bắt đầu bằng một dấu /', () => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, healthPath: 'health' });
    expect(form.controls.healthPath.invalid).toBe(true);
    form.patchValue({ healthPath: '//evil' });
    expect(form.controls.healthPath.invalid).toBe(true);
  });

  it('SECRET_REF mà thiếu secret thì form không hợp lệ', () => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, authType: 'SECRET_REF', secretCode: null });
    expect(form.invalid).toBe(true);
    form.patchValue({ secretCode: 's1' });
    expect(form.valid).toBe(true);
  });

  it('NONE không cần secret', () => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, authType: 'NONE', secretCode: null });
    expect(form.valid).toBe(true);
  });

  it('chế độ sửa khoá ô code và điền sẵn giá trị', () => {
    const form = buildServiceTargetForm(row);
    expect(form.controls.code.disabled).toBe(true);
    expect(form.getRawValue()).toMatchObject({ code: 'trade-bot', authType: 'SECRET_REF', secretCode: 's1', defaultTimeoutMs: 45000, headersText: 'X-A: 1', enabled: false });
  });
});

describe('parseHeaderLines', () => {
  it('đọc từng dòng Tên: giá trị và bỏ dòng trống', () => {
    expect(parseHeaderLines('X-A: 1\n\n  X-B :  two words \n')).toEqual({ 'X-A': '1', 'X-B': 'two words' });
  });

  it('dòng không có dấu hai chấm bị bỏ qua', () => {
    expect(parseHeaderLines('oops')).toEqual({});
  });
});

describe('toServiceTargetInput', () => {
  it('bỏ khoảng trắng và dấu / cuối của baseUrl', () => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, baseUrl: '  http://trade-bot:8080/ctx//  ', name: ' Trade bot ' });
    const input = toServiceTargetInput(form.getRawValue());
    expect(input.baseUrl).toBe('http://trade-bot:8080/ctx');
    expect(input.name).toBe('Trade bot');
  });

  it('NONE không mang secretCode, SECRET_REF mang secretCode', () => {
    const form = buildServiceTargetForm();
    form.patchValue({ ...valid, authType: 'NONE', secretCode: 'stale' });
    expect(toServiceTargetInput(form.getRawValue()).auth).toEqual({ type: 'NONE' });
    form.patchValue({ authType: 'SECRET_REF', secretCode: 's1' });
    expect(toServiceTargetInput(form.getRawValue()).auth).toEqual({ type: 'SECRET_REF', secretCode: 's1' });
  });
});

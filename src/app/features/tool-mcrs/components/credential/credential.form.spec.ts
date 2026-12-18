import { describe, expect, it } from 'vitest';
import type { CredentialDetail } from '../../models/credential.model';
import { buildCredentialForm, toCredentialInput } from './credential.form';

const detail: CredentialDetail = {
  id: 'a1', title: 'GH', site: 'github.com', username: 'ops', hasTotp: true, hasNote: true,
  updatedAt: null, createdAt: null, createdBy: null, version: 2,
};

describe('credential form', () => {
  it('tạo mới: bắt buộc site, tài khoản, mật khẩu', () => {
    const form = buildCredentialForm();
    expect(form.invalid).toBe(true);
    form.patchValue({ site: 'https://github.com', username: 'ops', password: 'pw' });
    expect(form.valid).toBe(true);
  });

  it('từ chối site không hợp lệ', () => {
    const form = buildCredentialForm();
    form.patchValue({ site: 'khong hop le', username: 'ops', password: 'pw' });
    expect(form.controls.site.invalid).toBe(true);
  });

  it('sửa: mật khẩu để trống vẫn hợp lệ và không nạp bí mật vào form', () => {
    const form = buildCredentialForm(detail);
    expect(form.valid).toBe(true);
    expect(form.getRawValue()).toMatchObject({ site: 'github.com', password: '', totp: '', note: '' });
  });

  it('toCredentialInput: bật xóa thì trả null', () => {
    const form = buildCredentialForm(detail);
    form.patchValue({ removeTotp: true });
    const out = toCredentialInput(form.getRawValue());
    expect(out.totp).toBeNull();
    expect(out.note).toBe('');
  });
});

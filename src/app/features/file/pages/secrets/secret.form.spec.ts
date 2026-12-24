import { describe, expect, it } from 'vitest';
import { buildSecretForm, toSecretRequest } from './secret.form';

const secret = { id: '1', name: 'n', category: 'c', code: 'K', status: 'ACTIVE' as const };

describe('secret form', () => {
  it('tạo mới bắt buộc nhập giá trị', () => {
    expect(buildSecretForm(null).controls.secretValue.invalid).toBe(true);
  });

  it('sửa mà để trống thì không gửi giá trị', () => {
    const form = buildSecretForm(secret);
    expect(form.valid).toBe(true);
    expect(toSecretRequest(form)).not.toHaveProperty('secretValue');
  });

  it('có giá trị mới thì gửi', () => {
    const form = buildSecretForm(secret);
    form.controls.secretValue.setValue(' moi ');
    expect(toSecretRequest(form).secretValue).toBe('moi');
  });
});

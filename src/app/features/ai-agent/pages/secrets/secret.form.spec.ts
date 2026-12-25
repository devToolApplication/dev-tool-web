import { describe, expect, it } from 'vitest';
import { buildSecretForm, toSecretRequest } from './secret.form';

const secret = {
  id: 'secret-1',
  category: 'GOOGLE_TTS',
  code: 'project-a',
  name: 'Project A',
  enabled: true,
};

describe('secret form', () => {
  it('tạo mới bắt buộc giá trị, sửa thì không', () => {
    const createForm = buildSecretForm(null);
    expect(createForm.controls.secretValue.invalid).toBe(true);
    createForm.controls.secretValue.setValue('   ');
    expect(createForm.controls.secretValue.invalid).toBe(true);
    expect(buildSecretForm(secret).controls.secretValue.valid).toBe(true);
  });

  it('toSecretRequest bỏ secretValue khi trống', () => {
    const form = buildSecretForm(secret);
    expect(toSecretRequest(form)).not.toHaveProperty('secretValue');
    form.controls.secretValue.setValue('  replacement  ');
    expect(toSecretRequest(form).secretValue).toBe('replacement');
  });
});

import { describe, expect, it } from 'vitest';
import { aTtsProfile } from '../../testing/tts-profile.fixtures';
import { buildTtsProfileForm, envProblem, parseEnv, toTtsProfile } from './tts-profile.form';

describe('tts-profile form', () => {
  it('sửa: đi một vòng form ra đúng cấu hình cũ và khoá llmType', () => {
    const form = buildTtsProfileForm(aTtsProfile());
    expect(form.controls.llmType.disabled).toBe(true);
    expect(toTtsProfile(form.getRawValue())).toEqual(aTtsProfile());
  });

  it('tạo mới: mặc định đủ để chỉ cần điền phần riêng, thiếu thì không hợp lệ', () => {
    const form = buildTtsProfileForm();
    expect(form.invalid).toBe(true);
    form.patchValue({ llmType: 'vieneu-v3', name: 'V', image: 'i', installScript: 's', gpuNames: ['RTX 3060'], voices: ['Binh'] });
    expect(form.valid).toBe(true);
    expect(toTtsProfile(form.getRawValue())).toMatchObject({ port: 8443, idleMinutes: 2, batchSize: 8, enabled: true, env: {} });
  });

  it('llmType chỉ chữ thường, số, gạch nối', () => {
    const form = buildTtsProfileForm();
    form.controls.llmType.setValue('Vie Neu');
    expect(form.controls.llmType.invalid).toBe(true);
  });

  it('biến môi trường: mỗi dòng TÊN=giá trị, giữ dấu = trong giá trị', () => {
    expect(parseEnv('A=1\n\n B_2=x=y ')).toEqual({ A: '1', B_2: 'x=y' });
  });

  it.each([
    ['sai dạng', 'abc', 'toolMcrs.ttsProfiles.form.envInvalid'],
    ['bí mật', 'HF_TOKEN=x', 'toolMcrs.ttsProfiles.form.envSecret'],
    ['đúng', 'TTS_DEVICE=cuda', null],
  ])('envProblem: %s', (_name, text, expected) => {
    expect(envProblem(text)).toBe(expected);
  });
});

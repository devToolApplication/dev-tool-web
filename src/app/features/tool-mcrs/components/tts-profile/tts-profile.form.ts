import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import type { TtsProfile } from '../../models/tts-profile.model';

const LLM_TYPE = /^[a-z0-9-]{2,40}$/;
const ENV_NAME = /^[A-Z_][A-Z0-9_]{0,63}$/;
const SECRET_NAME = /KEY|TOKEN|SECRET|PASSWORD/;

const envLines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

export function parseEnv(text: string): Record<string, string> {
  return Object.fromEntries(
    envLines(text).map((line) => {
      const at = line.indexOf('=');
      return [line.slice(0, at), line.slice(at + 1)];
    }),
  );
}

/** Key i18n của lỗi trong ô biến môi trường; `null` là hợp lệ. Cùng luật với tool-mcrs. */
export function envProblem(text: string): string | null {
  const lines = envLines(text);
  const names = Object.keys(parseEnv(text));
  if (lines.some((line) => !line.includes('=')) || names.some((name) => !ENV_NAME.test(name))) {
    return 'toolMcrs.ttsProfiles.form.envInvalid';
  }
  return names.some((name) => SECRET_NAME.test(name)) ? 'toolMcrs.ttsProfiles.form.envSecret' : null;
}

export type TtsProfileForm = ReturnType<typeof buildTtsProfileForm>;

export function buildTtsProfileForm(initial?: TtsProfile) {
  const text = (value: string, validators: ValidatorFn[]) =>
    new FormControl<string>(value, { nonNullable: true, validators: [Validators.required, ...validators] });
  const count = (value: number, min: number, max: number) =>
    new FormControl<number>(value, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(min), Validators.max(max)],
    });
  const tags = (value: readonly string[]) =>
    new FormControl<string[]>([...value], { nonNullable: true, validators: [Validators.required] });
  const env = Object.entries(initial?.env ?? {}).map(([name, value]) => `${name}=${value}`);
  return new FormGroup({
    llmType: new FormControl<string>(
      { value: initial?.llmType ?? '', disabled: !!initial },
      { nonNullable: true, validators: [Validators.required, Validators.pattern(LLM_TYPE)] },
    ),
    name: text(initial?.name ?? '', [Validators.maxLength(100)]),
    image: text(initial?.image ?? '', [Validators.maxLength(200)]),
    installScript: text(initial?.installScript ?? '', [Validators.maxLength(8000)]),
    env: new FormControl<string>(env.join('\n'), {
      nonNullable: true,
      validators: [(control) => (envProblem(String(control.value)) ? { env: true } : null)],
    }),
    diskGb: count(initial?.diskGb ?? 30, 1, 1000),
    gpuNames: tags(initial?.gpuNames ?? []),
    maxPricePerHour: count(initial?.maxPricePerHour ?? 0.2, 0.001, 100),
    port: count(initial?.port ?? 8443, 1, 65535),
    installMinutes: count(initial?.installMinutes ?? 15, 1, 120),
    idleMinutes: count(initial?.idleMinutes ?? 2, 1, 120),
    maxLifetimeMinutes: count(initial?.maxLifetimeMinutes ?? 240, 1, 1440),
    voices: tags(initial?.voices ?? []),
    batchSize: count(initial?.batchSize ?? 8, 1, 50),
    gpuBatch: count(initial?.gpuBatch ?? 32, 1, 256),
    enabled: new FormControl<boolean>(initial?.enabled ?? true, { nonNullable: true }),
  });
}

export function toTtsProfile(value: ReturnType<TtsProfileForm['getRawValue']>): TtsProfile {
  return { ...value, env: parseEnv(value.env) };
}

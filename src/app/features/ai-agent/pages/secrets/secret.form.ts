import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { Secret, SecretRequest } from '../../models/secret.model';

const text = (value: string, required = false) =>
  new FormControl(value, { nonNullable: true, validators: required ? [Validators.required] : [] });

export function buildSecretForm(initial: Secret | null) {
  return new FormGroup({
    category: text(initial?.category ?? '', true),
    code: text(initial?.code ?? '', true),
    name: text(initial?.name ?? '', true),
    description: text(initial?.description ?? ''),
    enabled: new FormControl(initial?.enabled ?? true, { nonNullable: true }),
    secretValue: new FormControl('', {
      nonNullable: true,
      validators: initial ? [] : [Validators.required, Validators.pattern(/.*\S.*/)],
    }),
  });
}

export function toSecretRequest(form: ReturnType<typeof buildSecretForm>): SecretRequest {
  const value = form.getRawValue();
  const secretValue = value.secretValue.trim();
  return {
    category: value.category.trim(),
    code: value.code.trim(),
    name: value.name.trim(),
    enabled: value.enabled,
    description: value.description.trim(),
    ...(secretValue ? { secretValue } : {}),
  };
}

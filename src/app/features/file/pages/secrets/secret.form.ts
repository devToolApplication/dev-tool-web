import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { Secret, SecretRequest } from '../../models/secret.model';

const text = (value: string, required = false) =>
  new FormControl<string>(value, {
    nonNullable: true,
    validators: required ? [Validators.required] : [],
  });

/** Giá trị đã lưu không bao giờ nạp lại; chỉ bắt buộc khi tạo mới. */
export function buildSecretForm(initial: Secret | null) {
  return new FormGroup({
    name: text(initial?.name ?? '', true),
    category: text(initial?.category ?? '', true),
    code: text(initial?.code ?? '', true),
    description: text(initial?.description ?? ''),
    active: new FormControl<boolean>(initial ? initial.status === 'ACTIVE' : true, {
      nonNullable: true,
    }),
    secretValue: text('', !initial),
  });
}

export function toSecretRequest(form: ReturnType<typeof buildSecretForm>): SecretRequest {
  const value = form.getRawValue();
  const secretValue = value.secretValue.trim();
  return {
    name: value.name.trim(),
    category: value.category.trim(),
    code: value.code.trim(),
    description: value.description.trim(),
    status: value.active ? 'ACTIVE' : 'INACTIVE',
    ...(secretValue ? { secretValue } : {}),
  };
}

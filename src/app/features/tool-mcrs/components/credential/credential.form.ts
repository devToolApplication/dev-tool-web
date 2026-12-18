import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import type { CredentialDetail, CredentialInput } from '../../models/credential.model';

const SITE_PATTERN = /^(https?:\/\/)?[^\s/?#]+\.[^\s/?#]+[^\s]*$/i;

export type CredentialForm = ReturnType<typeof buildCredentialForm>;

/** Form tạo/sửa. Sửa: mật khẩu bắt buộc chỉ khi tạo mới; bí mật bỏ trống là giữ nguyên. */
export function buildCredentialForm(initial?: CredentialDetail) {
  const text = (value: string, validators: ValidatorFn[] = []) =>
    new FormControl<string>(value, { nonNullable: true, validators });
  return new FormGroup({
    title: text(initial?.title ?? '', [Validators.maxLength(120)]),
    site: text(initial?.site ?? '', [Validators.required, Validators.maxLength(255), Validators.pattern(SITE_PATTERN)]),
    username: text(initial?.username ?? '', [Validators.required, Validators.maxLength(255)]),
    password: text('', (initial ? [Validators.maxLength(1024)] : [Validators.required, Validators.maxLength(1024)])),
    totp: text('', [Validators.maxLength(512)]),
    note: text('', [Validators.maxLength(4000)]),
    removeTotp: new FormControl<boolean>(false, { nonNullable: true }),
    removeNote: new FormControl<boolean>(false, { nonNullable: true }),
  });
}

export type CredentialFormValue = ReturnType<CredentialForm['getRawValue']>;

export function toCredentialInput(value: CredentialFormValue): CredentialInput {
  return {
    title: value.title,
    site: value.site,
    username: value.username,
    password: value.password,
    totp: value.removeTotp ? null : value.totp,
    note: value.removeNote ? null : value.note,
  };
}

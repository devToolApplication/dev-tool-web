import type { CredentialDetailDto, CredentialSummaryDto, CredentialTotpDto } from './credential.dto';
import type { CredentialDetail, CredentialInput, CredentialSummary, TotpCode } from './credential.model';

function toDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toCredentialSummary(dto: CredentialSummaryDto): CredentialSummary {
  return {
    id: dto.id,
    title: dto.title?.trim() || null,
    site: dto.site,
    username: dto.username,
    hasTotp: dto.hasTotp === true,
    updatedAt: toDate(dto.updatedAt),
  };
}

export function toCredentialDetail(dto: CredentialDetailDto): CredentialDetail {
  return {
    ...toCredentialSummary(dto),
    hasNote: dto.hasNote === true,
    createdAt: toDate(dto.createdAt),
    createdBy: dto.createdBy ?? null,
    version: dto.version,
  };
}

export function toTotpCode(dto: CredentialTotpDto): TotpCode {
  return { code: dto.code, secondsRemaining: dto.secondsRemaining, period: dto.period };
}

/** Body tạo: bỏ trường tùy chọn rỗng. */
export function toCreateBody(input: CredentialInput): Record<string, unknown> {
  return {
    ...(input.title.trim() ? { title: input.title.trim() } : {}),
    site: input.site.trim(),
    username: input.username.trim(),
    password: input.password,
    ...(input.totp?.trim() ? { totp: input.totp.trim() } : {}),
    ...(input.note?.trim() ? { note: input.note } : {}),
  };
}

/** Body sửa: bí mật bỏ trống thì không gửi (giữ nguyên); `null` thì gửi `null` (xóa). */
export function toUpdateBody(input: CredentialInput, version: number): Record<string, unknown> {
  const body: Record<string, unknown> = {
    title: input.title.trim() || null,
    site: input.site.trim(),
    username: input.username.trim(),
    version,
  };
  if (input.password) {
    body['password'] = input.password;
  }
  if (input.totp === null) {
    body['totp'] = null;
  } else if (input.totp.trim()) {
    body['totp'] = input.totp.trim();
  }
  if (input.note === null) {
    body['note'] = null;
  } else if (input.note.trim()) {
    body['note'] = input.note;
  }
  return body;
}

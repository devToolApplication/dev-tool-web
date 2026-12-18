export interface CredentialSummary {
  readonly id: string;
  readonly title: string | null;
  readonly site: string;
  readonly username: string;
  readonly hasTotp: boolean;
  readonly updatedAt: Date | null;
}

export interface CredentialDetail extends CredentialSummary {
  readonly hasNote: boolean;
  readonly createdAt: Date | null;
  readonly createdBy: string | null;
  readonly version: number;
}

export interface TotpCode {
  readonly code: string;
  readonly secondsRemaining: number;
  readonly period: number;
}

export interface CredentialSearchCriteria {
  readonly q: string | null;
  readonly page: number;
  readonly size: number;
}

/** Dữ liệu form tạo/sửa. `null` ở `totp`/`note` khi sửa nghĩa là xóa, chuỗi rỗng nghĩa là giữ nguyên. */
export interface CredentialInput {
  readonly title: string;
  readonly site: string;
  readonly username: string;
  readonly password: string;
  readonly totp: string | null;
  readonly note: string | null;
}

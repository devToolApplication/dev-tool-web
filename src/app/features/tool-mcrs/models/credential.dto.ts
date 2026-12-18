export interface CredentialSummaryDto {
  readonly id: string;
  readonly title?: string | null;
  readonly site: string;
  readonly username: string;
  readonly hasTotp?: boolean;
  readonly updatedAt?: string | null;
}

export interface CredentialDetailDto extends CredentialSummaryDto {
  readonly hasNote?: boolean;
  readonly createdAt?: string | null;
  readonly createdBy?: string | null;
  readonly version: number;
}

export interface CredentialPasswordDto {
  readonly password: string;
}

export interface CredentialNoteDto {
  readonly note: string;
}

export interface CredentialTotpDto {
  readonly code: string;
  readonly secondsRemaining: number;
  readonly period: number;
}

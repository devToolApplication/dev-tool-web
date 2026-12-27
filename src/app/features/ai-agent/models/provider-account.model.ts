import type { LoginDto, ProviderAccountDto, QuotaWindowDto } from './provider-account.dto';

export type AccountProvider = 'CODEX' | 'CLAUDE' | 'AGY';
export type AuthType = 'LOGIN' | 'API_KEY' | 'TOKEN';
export type AccountStatus = 'ACTIVE' | 'DISABLED' | 'NEEDS_LOGIN';
export type LoginStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
export type LoginMethod = 'CALLBACK' | 'DEVICE' | 'CODE';
export type LoginProvider = AccountProvider;
export type ApiKeyProvider = Extract<AccountProvider, 'CODEX' | 'CLAUDE'>;

export type QuotaWindow = Readonly<QuotaWindowDto>;
export type ProviderAccount = Readonly<ProviderAccountDto>;
export type DeviceLogin = Readonly<LoginDto>;

export interface NewApiKeyAccount {
  readonly provider: ApiKeyProvider;
  readonly label: string;
  readonly apiKey: string;
  readonly maxConcurrent: number;
}

export interface NewLogin {
  readonly provider?: LoginProvider;
  readonly label: string;
  readonly maxConcurrent?: number;
  readonly method?: LoginMethod;
}

export interface AccountChanges {
  readonly label?: string;
  readonly enabled?: boolean;
  readonly maxConcurrent?: number;
  readonly credentialId?: string | null;
}

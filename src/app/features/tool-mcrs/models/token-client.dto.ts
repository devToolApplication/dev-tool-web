import type { TokenClientId, TokenClientStatus } from './token-client-status';

export interface TokenClientDto {
  readonly clientId: TokenClientId;
  readonly label?: string | null;
  readonly purposeKey?: string | null;
  readonly status: TokenClientStatus;
  readonly expiresAt: string | null;
  readonly lastSuccessAt?: string | null;
  readonly lastFetchedAt?: string | null;
  readonly lastErrorAt?: string | null;
  readonly retryCount?: number | null;
  readonly roles?: readonly string[] | null;
  readonly audiences?: readonly string[] | null;
}

export interface TokenClientSecretConfigDto {
  readonly clientId: TokenClientId;
  readonly secretConfigured: boolean;
}

export interface TokenClientConfigDto {
  readonly tokenUri?: string | null;
  readonly tokenHost?: string | null;
  readonly timeoutMs: number | null;
  readonly retryAttempts?: number | null;
  readonly maxAttempts?: number | null;
  readonly backoffMs?: readonly number[] | null;
  readonly refreshSkewSeconds?: number | null;
  readonly refreshMarginSeconds?: number | null;
  readonly clients?: readonly TokenClientSecretConfigDto[] | null;
}

export interface TokenInfoDto {
  readonly clientId: TokenClientId;
  readonly accessToken: string;
  readonly tokenType: string;
  readonly issuedAt: string | null;
  readonly expiresAt: string | null;
  readonly expiresInSeconds: number | null;
  readonly fromCache: boolean;
}

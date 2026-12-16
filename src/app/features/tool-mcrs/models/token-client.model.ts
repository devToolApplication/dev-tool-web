import type { TokenClientId, TokenClientStatus } from './token-client-status';

export interface TokenClient {
  readonly clientId: TokenClientId;
  readonly label: string | null;
  readonly purposeKey: string | null;
  readonly status: TokenClientStatus;
  readonly expiresAt: Date | null;
  readonly lastSuccessAt: Date | null;
  readonly lastErrorAt: Date | null;
  readonly retryCount: number | null;
  readonly roles: readonly string[] | null;
  readonly audiences: readonly string[] | null;
}

export interface TokenClientSecretConfig {
  readonly clientId: TokenClientId;
  readonly secretConfigured: boolean;
}

export interface TokenClientConfig {
  readonly tokenUri: string | null;
  readonly timeoutMs: number | null;
  readonly retryAttempts: number | null;
  readonly backoffMs: readonly number[] | null;
  readonly refreshSkewSeconds: number | null;
  readonly clients: readonly TokenClientSecretConfig[] | null;
}

export interface TokenInfo {
  readonly clientId: TokenClientId;
  readonly accessToken: string;
  readonly tokenType: string;
  readonly issuedAt: Date | null;
  readonly expiresAt: Date | null;
  readonly expiresInSeconds: number | null;
  readonly fromCache: boolean;
}

export interface RevealedToken {
  readonly value: string;
  readonly expiresAt: Date | null;
  readonly revealedUntil: number;
}

export type TokenAction = 'reveal' | 'copy' | 'refresh';
export type TokenClientBusyAction = TokenAction | null;

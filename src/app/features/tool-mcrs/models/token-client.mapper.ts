import type { TokenClientConfigDto, TokenClientDto, TokenInfoDto } from './token-client.dto';
import type { TokenClient, TokenClientConfig, TokenInfo } from './token-client.model';

function parseDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toTokenClient(dto: TokenClientDto): TokenClient {
  return {
    clientId: dto.clientId,
    label: dto.label ?? null,
    purposeKey: dto.purposeKey ?? null,
    status: dto.status,
    expiresAt: parseDate(dto.expiresAt),
    lastSuccessAt: parseDate(dto.lastSuccessAt ?? dto.lastFetchedAt),
    lastErrorAt: parseDate(dto.lastErrorAt),
    retryCount: dto.retryCount ?? null,
    roles: dto.roles ?? null,
    audiences: dto.audiences ?? null,
  };
}

export function toTokenClientConfig(dto: TokenClientConfigDto): TokenClientConfig {
  return {
    tokenUri: dto.tokenUri ?? dto.tokenHost ?? null,
    timeoutMs: dto.timeoutMs,
    retryAttempts: dto.retryAttempts ?? dto.maxAttempts ?? null,
    backoffMs: dto.backoffMs ?? null,
    refreshSkewSeconds: dto.refreshSkewSeconds ?? dto.refreshMarginSeconds ?? null,
    clients: dto.clients?.map((client) => ({
      clientId: client.clientId,
      secretConfigured: client.secretConfigured,
    })) ?? null,
  };
}

export function toTokenInfo(dto: TokenInfoDto): TokenInfo {
  return {
    clientId: dto.clientId,
    accessToken: dto.accessToken,
    tokenType: dto.tokenType,
    issuedAt: parseDate(dto.issuedAt),
    expiresAt: parseDate(dto.expiresAt),
    expiresInSeconds: dto.expiresInSeconds,
    fromCache: dto.fromCache,
  };
}

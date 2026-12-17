import { describe, expect, it } from 'vitest';
import { toTokenClient, toTokenClientConfig, toTokenInfo } from './token-client.mapper';
import { toTokenError } from './token-error.mapper';

describe('token mappers', () => {
  it('toTokenClient: đổi chuỗi thời gian thành Date và null khi trống hoặc sai', () => {
    const client = toTokenClient({
      clientId: 'tool-mcrs',
      status: 'OK',
      expiresAt: '2026-12-16T10:05:00Z',
      lastSuccessAt: null,
      lastFetchedAt: '2026-12-16T10:00:00Z',
      lastErrorAt: 'khong-hop-le',
    });
    expect(client.expiresAt?.toISOString()).toBe('2026-12-16T10:05:00.000Z');
    expect(client.lastSuccessAt?.toISOString()).toBe('2026-12-16T10:00:00.000Z');
    expect(client.lastErrorAt).toBeNull();
    expect(client.label).toBeNull();
  });

  it('toTokenClientConfig: nhận cả tên trường thay thế và không có secret', () => {
    const config = toTokenClientConfig({
      tokenHost: 'keycloak.example',
      timeoutMs: 5000,
      maxAttempts: 3,
      refreshMarginSeconds: 30,
      clients: [{ clientId: 'trade-bot-ai', secretConfigured: true }],
    });
    expect(config).toEqual({
      tokenUri: 'keycloak.example',
      timeoutMs: 5000,
      retryAttempts: 3,
      backoffMs: null,
      refreshSkewSeconds: 30,
      clients: [{ clientId: 'trade-bot-ai', secretConfigured: true }],
    });
  });

  it('toTokenInfo: giữ nguyên token và đổi thời gian', () => {
    const info = toTokenInfo({
      clientId: 'trade-bot-ai',
      accessToken: 'abc',
      tokenType: 'Bearer',
      issuedAt: '2026-12-16T10:00:00Z',
      expiresAt: null,
      expiresInSeconds: 245,
      fromCache: true,
    });
    expect(info.accessToken).toBe('abc');
    expect(info.issuedAt?.toISOString()).toBe('2026-12-16T10:00:00.000Z');
    expect(info.expiresAt).toBeNull();
    expect(info.fromCache).toBe(true);
  });

  it('toTokenError: thời gian sai thành null, trường thiếu thành null', () => {
    const error = toTokenError({ at: 'sai', clientId: 'tool-mcrs', code: 'TOOL_01' });
    expect(error.at).toBeNull();
    expect(error.message).toBeNull();
    expect(error.attempts).toBeNull();
    expect(error.code).toBe('TOOL_01');
  });
});

import { describe, expect, it } from 'vitest';
import type { TokenClient } from '../../models/token-client.model';
import { toTokenClientCardVm } from './connection.vm';

describe('toTokenClientCardVm', () => {
  it('uses the not-reported key when lastSuccessAt is null', () => {
    const client: TokenClient = {
      clientId: 'tool-mcrs',
      label: null,
      purposeKey: null,
      status: 'UNKNOWN',
      expiresAt: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      retryCount: null,
      roles: null,
      audiences: null,
    };
    expect(toTokenClientCardVm(client, undefined, undefined, null, 0, 'vi').lastSuccessAt).toBe(
      'toolMcrs.connection.common.notReported',
    );
  });
});

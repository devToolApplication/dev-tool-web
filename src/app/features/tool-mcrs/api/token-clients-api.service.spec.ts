import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { TokenClientsApiService } from './token-clients-api.service';

const base = () => `${environment.apiUrl.toolMcrsAdminUrl}/token-clients`;

describe('TokenClientsApiService', () => {
  it('getClients: GET /token-clients và bóc envelope', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TokenClientsApiService).getClients());
    const req = http.expectOne(base());
    expect(req.request.method).toBe('GET');
    req.flush(envelope([{ clientId: 'tool-mcrs', status: 'UNKNOWN', expiresAt: null }]));
    const clients = await p;
    expect(clients).toHaveLength(1);
    expect(clients[0].clientId).toBe('tool-mcrs');
    http.verify();
  });

  it('getConfig: GET /token-clients/config', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TokenClientsApiService).getConfig());
    http.expectOne(`${base()}/config`).flush(envelope({ tokenUri: 'https://k/token', timeoutMs: 5000 }));
    expect((await p).tokenUri).toBe('https://k/token');
    http.verify();
  });

  it('getRecentErrors: gửi hours=24 mặc định', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TokenClientsApiService).getRecentErrors());
    const req = http.expectOne((r) => r.url === `${base()}/errors`);
    expect(req.request.params.get('hours')).toBe('24');
    req.flush(envelope([]));
    expect(await p).toEqual([]);
    http.verify();
  });

  it('getToken: GET /token-clients/{clientId}/token', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TokenClientsApiService).getToken('trade-bot-ai'));
    const req = http.expectOne(`${base()}/trade-bot-ai/token`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope({ clientId: 'trade-bot-ai', accessToken: 't', tokenType: 'Bearer', issuedAt: null, expiresAt: null, expiresInSeconds: 10, fromCache: true }));
    expect((await p).accessToken).toBe('t');
    http.verify();
  });

  it('refreshToken: POST /token-clients/{clientId}/token/refresh', async () => {
    const http = setupHttp();
    const p = firstValueFrom(TestBed.inject(TokenClientsApiService).refreshToken('tool-mcrs'));
    const req = http.expectOne(`${base()}/tool-mcrs/token/refresh`);
    expect(req.request.method).toBe('POST');
    req.flush(envelope({ clientId: 'tool-mcrs', accessToken: 'n', tokenType: 'Bearer', issuedAt: null, expiresAt: null, expiresInSeconds: 300, fromCache: false }));
    expect((await p).fromCache).toBe(false);
    http.verify();
  });
});

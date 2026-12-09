import { HttpClient, HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { TRADE_BOT_MOCK_HANDLERS, matchPattern } from './mock-handler';
import { provideTradeBotBackend } from './trade-bot-mock.providers';

const base = environment.apiUrl.tradeBotUrl;
const admin = environment.apiUrl.tradeBotAdminUrl;

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptorsFromDi()),
      ...provideTradeBotBackend(true),
      {
        provide: TRADE_BOT_MOCK_HANDLERS,
        multi: true,
        useValue: [
          { method: 'GET', pattern: '/setups/:code', handle: (r: { params: Record<string, string>; query: Map<string, string> }) => ({ code: r.params['code'], p: r.query.get('p') }) },
          { method: 'POST', pattern: '/x', handle: () => ({ status: 409, errorCode: 'CONFLICT', errorMessage: 'trùng' }) },
        ],
      },
    ],
  });
  return TestBed.inject(HttpClient);
}

describe('TradeBotMockInterceptor', () => {
  it('đăng ký interceptor', () => {
    setup();
    expect(TestBed.inject(HTTP_INTERCEPTORS).length).toBe(1);
  });

  it('trả envelope đúng hợp đồng với params và query', async () => {
    const http = setup();
    const res = await firstValueFrom(http.get<any>(`${base}/setups/A%20B?p=1`));
    expect(res.status).toBe(200);
    expect(res.path).toBe('/setups/A%20B');
    expect(res.traceId).toBeTruthy();
    expect(res.data).toEqual({ code: 'A B', p: '1' });
  });

  it('path không có handler trả 404 MOCK_NOT_FOUND', async () => {
    const http = setup();
    const err: any = await firstValueFrom(http.get(`${admin}/nope`)).catch((e) => e);
    expect(err.status).toBe(404);
    expect(err.error.errorCode).toBe('MOCK_NOT_FOUND');
  });

  it('handler trả status lỗi thì ném HttpErrorResponse mang envelope', async () => {
    const http = setup();
    const err: any = await firstValueFrom(http.post(`${base}/x`, {})).catch((e) => e);
    expect(err.status).toBe(409);
    expect(err.error.errorCode).toBe('CONFLICT');
  });

  it('không chặn URL ngoài trade-bot', () => {
    expect(matchPattern('/a/:b', '/a/1')).toEqual({ b: '1' });
    expect(matchPattern('/a/:b', '/a')).toBeNull();
  });
});

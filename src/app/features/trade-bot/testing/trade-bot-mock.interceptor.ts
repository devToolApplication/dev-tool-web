import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http';
import { Inject, Injectable, Optional } from '@angular/core';
import { Observable, delay, of, throwError } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import { MockHandler, MockResult, TRADE_BOT_MOCK_HANDLERS, matchPattern } from './mock-handler';

export const MOCK_LATENCY_MS = 150;

function isResult(value: unknown): value is MockResult {
  return typeof value === 'object' && value !== null && ('status' in value || 'errorCode' in value) && !Array.isArray(value);
}

/**
 * Chặn mọi request tới trade-bot-mcrs khi `environment.tradeBotMock` bật và trả envelope
 * `{traceId, path, status, data}` đúng hợp đồng BE. Tắt cờ là gọi BE thật, không sửa code gọi API.
 */
@Injectable()
export class TradeBotMockInterceptor implements HttpInterceptor {
  private readonly handlers: MockHandler[];

  constructor(@Optional() @Inject(TRADE_BOT_MOCK_HANDLERS) groups: MockHandler[][] | null) {
    this.handlers = (groups ?? []).flat();
  }

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const admin = req.url.startsWith(environment.apiUrl.tradeBotAdminUrl);
    const base = admin ? environment.apiUrl.tradeBotAdminUrl : environment.apiUrl.tradeBotUrl;
    if (!req.url.startsWith(base)) return next.handle(req);

    const [rawPath, rawQuery = ''] = req.url.slice(base.length).split('?');
    const path = rawPath || '/';
    const query = new Map<string, string>();
    for (const [k, v] of new URLSearchParams(rawQuery)) query.set(k, v);
    for (const k of req.params.keys()) query.set(k, req.params.get(k) ?? '');

    for (const h of this.handlers) {
      if (h.method !== req.method) continue;
      const params = matchPattern(h.pattern, path);
      if (!params) continue;
      const out = h.handle({ method: req.method, path, admin, params, query, body: req.body });
      const result: MockResult = isResult(out) ? out : { data: out };
      return this.respond(req, path, result);
    }
    return this.respond(req, path, {
      status: 404,
      errorCode: 'MOCK_NOT_FOUND',
      errorMessage: `Chưa có mock cho ${req.method} ${path}`,
    });
  }

  private respond(req: HttpRequest<unknown>, path: string, r: MockResult): Observable<HttpEvent<unknown>> {
    const status = r.status ?? 200;
    const body = r.raw ?? {
      traceId: `mock-${Date.now().toString(36)}`,
      path,
      status,
      ...(r.errorCode ? { errorCode: r.errorCode, errorMessage: r.errorMessage } : {}),
      data: r.data ?? null,
    };
    const out$: Observable<HttpEvent<unknown>> =
      status >= 400
        ? throwError(() => new HttpErrorResponse({ status, url: req.url, error: body, statusText: r.errorCode ?? 'Mock error' }))
        : of(new HttpResponse({ status, url: req.url, body }));
    return out$.pipe(delay(MOCK_LATENCY_MS));
  }
}

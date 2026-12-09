import { HTTP_INTERCEPTORS } from '@angular/common/http';
import type { Provider } from '@angular/core';
import { environment } from '../../../../enviroment/environment';
import { provideTradeBotRealtime } from '../../../core/integrations/stomp/realtime.providers';
import { provideMockTradeBotRealtime } from './mock-realtime';
import { TradeBotMockInterceptor } from './trade-bot-mock.interceptor';

/** Gom provider theo cờ môi trường: mock (dev) hoặc realtime thật (prod). */
export function provideTradeBotBackend(mock: boolean = environment.tradeBotMock): Provider[] {
  return mock
    ? [{ provide: HTTP_INTERCEPTORS, useClass: TradeBotMockInterceptor, multi: true }, ...provideMockTradeBotRealtime()]
    : provideTradeBotRealtime();
}

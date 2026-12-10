import { HTTP_INTERCEPTORS } from '@angular/common/http';
import type { Provider } from '@angular/core';
import { environment } from '../../../../enviroment/environment';
import { provideTradeBotRealtime } from '../../../core/integrations/stomp/realtime.providers';
import { inject } from '@angular/core';
import { MockDb } from './mock-db';
import { MockDbOps } from './mock-ops';
import { MockDbP5 } from './mock-p5';
import { TRADE_BOT_MOCK_HANDLERS } from './mock-handler';
import { provideMockTradeBotRealtime } from './mock-realtime';
import { TradeBotMockInterceptor } from './trade-bot-mock.interceptor';

/** Gom provider theo cờ môi trường: mock (dev) hoặc realtime thật (prod). */
export function provideTradeBotBackend(mock: boolean = environment.tradeBotMock): Provider[] {
  return mock
    ? [
        { provide: HTTP_INTERCEPTORS, useClass: TradeBotMockInterceptor, multi: true },
        { provide: TRADE_BOT_MOCK_HANDLERS, multi: true, useFactory: () => inject(MockDb).handlers() },
        { provide: TRADE_BOT_MOCK_HANDLERS, multi: true, useFactory: () => inject(MockDbP5).handlers() },
        { provide: TRADE_BOT_MOCK_HANDLERS, multi: true, useFactory: () => inject(MockDbOps).handlers() },
        ...provideMockTradeBotRealtime(),
      ]
    : provideTradeBotRealtime();
}

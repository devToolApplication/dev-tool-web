import { signal } from '@angular/core';
import type { Provider } from '@angular/core';
import { NEVER } from 'rxjs';
import type { Observable } from 'rxjs';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import type { RealtimeClient } from '../../../core/integrations/stomp/realtime-client';

/** Realtime giả: luôn "connected", không phát sự kiện. Màn hình tự có dữ liệu từ HTTP mock. */
export class MockRealtimeClient implements RealtimeClient {
  readonly status = signal<'connected'>('connected').asReadonly();
  readonly fallback = signal(false).asReadonly();
  watch<T>(_topic: string): Observable<T> {
    return NEVER;
  }
}

export function provideMockTradeBotRealtime(): Provider[] {
  return [{ provide: TRADE_BOT_REALTIME, useClass: MockRealtimeClient }];
}

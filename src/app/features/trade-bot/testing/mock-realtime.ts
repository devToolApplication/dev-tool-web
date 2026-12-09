import { Injectable, inject, signal } from '@angular/core';
import type { Provider } from '@angular/core';
import { NEVER, filter } from 'rxjs';
import { MockDb } from './mock-db';
import type { Observable } from 'rxjs';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import type { RealtimeClient } from '../../../core/integrations/stomp/realtime-client';

/** Realtime giả: luôn "connected", không phát sự kiện. Màn hình tự có dữ liệu từ HTTP mock. */
@Injectable()
export class MockRealtimeClient implements RealtimeClient {
  readonly status = signal<'connected'>('connected').asReadonly();
  readonly fallback = signal(false).asReadonly();
  private readonly db = inject(MockDb);
  watch<T>(topic: string): Observable<T> {
    if (topic === '/topic/ai-jobs') return this.db.jobEvents$ as Observable<T>;
    if (topic.startsWith('/topic/ai-jobs.')) {
      const id = topic.slice('/topic/ai-jobs.'.length);
      return this.db.jobEvents$.pipe(filter((j) => j['id'] === id)) as Observable<T>;
    }
    return NEVER;
  }
}

export function provideMockTradeBotRealtime(): Provider[] {
  return [{ provide: TRADE_BOT_REALTIME, useClass: MockRealtimeClient }];
}

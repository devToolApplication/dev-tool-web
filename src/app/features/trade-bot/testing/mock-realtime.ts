import { Injectable, inject, signal } from '@angular/core';
import type { Provider } from '@angular/core';
import { NEVER, Subject, filter, interval, map, merge } from 'rxjs';
import { MockDb } from './mock-db';
import { MockDbP5 } from './mock-p5';
import type { Observable } from 'rxjs';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import type { RealtimeClient } from '../../../core/integrations/stomp/realtime-client';

/** Realtime giả: luôn "connected", không phát sự kiện. Màn hình tự có dữ liệu từ HTTP mock. */
@Injectable()
export class MockRealtimeClient implements RealtimeClient {
  readonly status = signal<'connected'>('connected').asReadonly();
  private readonly fallbackState = signal(false);
  readonly fallback = this.fallbackState.asReadonly();
  private readonly db = inject(MockDb);
  private readonly p5 = inject(MockDbP5);
  private readonly manualSignals$ = new Subject<unknown>();

  constructor() {
    // Điều khiển cho E2E/dev: đẩy tín hiệu ngay, ngắt/nối lại kết nối trực tiếp.
    (window as unknown as { __tradeBotMock?: unknown }).__tradeBotMock = {
      pushSignal: () => this.manualSignals$.next(this.p5.newSignal()),
      disconnect: () => this.fallbackState.set(true),
      reconnect: () => this.fallbackState.set(false),
    };
  }

  watch<T>(topic: string): Observable<T> {
    if (topic === '/topic/ai-jobs') return this.db.jobEvents$ as Observable<T>;
    if (topic.startsWith('/topic/ai-jobs.')) {
      const id = topic.slice('/topic/ai-jobs.'.length);
      return merge(
        this.db.jobEvents$.pipe(filter((j) => j['id'] === id), map(() => ({ kind: 'STATUS', id }))),
        this.db.callEvents$.pipe(filter((c) => c['jobId'] === id), map((call) => ({ kind: 'CALL', id, call }))),
      ) as Observable<T>;
    }
    if (topic === '/topic/signals') return merge(interval(20_000).pipe(map(() => this.p5.newSignal() as unknown)), this.manualSignals$) as Observable<T>;
    if (topic.startsWith('/topic/candles.live.')) {
      // Nến giờ hiện tại nhích giá mỗi 3 giây, đủ để thấy cờ "đang chạy" trên chart khi chạy mock.
      const step = 3_600_000;
      let px = 100;
      return interval(3000).pipe(map((n) => ({ t: Math.floor(Date.now() / step) * step, o: 100, h: 106, l: 94, c: (px += Math.sin(n) * 0.4), v: 500 + n }))) as Observable<T>;
    }
    return NEVER;
  }
}

export function provideMockTradeBotRealtime(): Provider[] {
  return [{ provide: TRADE_BOT_REALTIME, useClass: MockRealtimeClient }];
}

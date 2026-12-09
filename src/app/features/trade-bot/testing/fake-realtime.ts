import { signal } from '@angular/core';
import { Subject } from 'rxjs';
import type { Observable } from 'rxjs';
import type { RealtimeClient, RealtimeStatus } from '../../../core/integrations/stomp/realtime-client';

/** Realtime điều khiển được trong test: `emit(topic, payload)`, `fallback.set(true)`. */
export class FakeRealtime implements RealtimeClient {
  readonly status = signal<RealtimeStatus>('connected');
  readonly fallback = signal(false);
  private readonly topics = new Map<string, Subject<unknown>>();

  watch<T>(topic: string): Observable<T> {
    let s = this.topics.get(topic);
    if (!s) this.topics.set(topic, (s = new Subject<unknown>()));
    return s.asObservable() as Observable<T>;
  }

  emit(topic: string, payload: unknown): void {
    this.topics.get(topic)?.next(payload);
  }
}

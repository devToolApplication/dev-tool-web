import { InjectionToken, Signal } from '@angular/core';
import type { Observable } from 'rxjs';

export type RealtimeStatus = 'connected' | 'connecting' | 'disconnected';

export interface RealtimeClient {
  readonly status: Signal<RealtimeStatus>;
  /** true khi mất kết nối quá 5 giây: màn hình chuyển sang polling. */
  readonly fallback: Signal<boolean>;
  watch<T>(topic: string): Observable<T>;
}

export const TRADE_BOT_REALTIME = new InjectionToken<RealtimeClient>('TRADE_BOT_REALTIME');

export interface StompLikeSubscription {
  unsubscribe(): void;
}

export interface StompLikeClient {
  activate(): void;
  deactivate(): void | Promise<void>;
  subscribe(destination: string, callback: (message: { body: string }) => void): StompLikeSubscription;
}

export interface StompClientConfig {
  readonly url: string;
  readonly reconnectDelay: number;
  readonly heartbeatIncoming: number;
  readonly heartbeatOutgoing: number;
  /** Gọi trước mỗi lần nối (kể cả nối lại) để lấy header kèm token mới. */
  readonly beforeConnect: () => Record<string, string>;
  readonly onConnect: () => void;
  readonly onDisconnect: () => void;
}

export type StompClientFactory = (config: StompClientConfig) => StompLikeClient;

export const STOMP_CLIENT_FACTORY = new InjectionToken<StompClientFactory>('STOMP_CLIENT_FACTORY');

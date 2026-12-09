import { Client } from '@stomp/stompjs';
import { signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import type {
  RealtimeClient,
  RealtimeStatus,
  StompClientConfig,
  StompClientFactory,
  StompLikeClient,
  StompLikeSubscription,
} from './realtime-client';

export const FALLBACK_AFTER_MS = 5000;
export const RECONNECT_DELAY_MS = 5000;
export const HEARTBEAT_MS = 10000;

/** Factory thật: duy nhất chỗ dùng `@stomp/stompjs`. */
export const defaultStompClientFactory: StompClientFactory = (config: StompClientConfig): StompLikeClient => {
  const client = new Client({
    brokerURL: config.url,
    reconnectDelay: config.reconnectDelay,
    heartbeatIncoming: config.heartbeatIncoming,
    heartbeatOutgoing: config.heartbeatOutgoing,
    beforeConnect: () => {
      client.connectHeaders = config.beforeConnect();
    },
    onConnect: () => config.onConnect(),
    onWebSocketClose: () => config.onDisconnect(),
  });
  return client;
};

interface TopicEntry {
  readonly subject: Subject<unknown>;
  subscribers: number;
  subscription: StompLikeSubscription | null;
}

export class StompRealtimeClient implements RealtimeClient {
  private readonly statusState = signal<RealtimeStatus>('disconnected');
  private readonly fallbackState = signal(false);
  private readonly topics = new Map<string, TopicEntry>();
  private client: StompLikeClient | null = null;
  private connected = false;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  readonly status = this.statusState.asReadonly();
  readonly fallback = this.fallbackState.asReadonly();

  constructor(
    private readonly url: string,
    private readonly getToken: () => string | undefined,
    private readonly factory: StompClientFactory = defaultStompClientFactory,
  ) {}

  watch<T>(topic: string): Observable<T> {
    return new Observable<T>((observer) => {
      const entry = this.acquire(topic);
      const sub = (entry.subject as Subject<T>).subscribe(observer);
      return () => {
        sub.unsubscribe();
        this.release(topic);
      };
    });
  }

  private acquire(topic: string): TopicEntry {
    let entry = this.topics.get(topic);
    if (!entry) {
      entry = { subject: new Subject<unknown>(), subscribers: 0, subscription: null };
      this.topics.set(topic, entry);
    }
    entry.subscribers++;
    if (!this.client) {
      this.connect();
    } else if (this.connected && !entry.subscription) {
      this.subscribeTopic(topic, entry);
    }
    return entry;
  }

  private release(topic: string): void {
    const entry = this.topics.get(topic);
    if (!entry) {
      return;
    }
    entry.subscribers--;
    if (entry.subscribers > 0) {
      return;
    }
    entry.subscription?.unsubscribe();
    this.topics.delete(topic);
    if (this.topics.size === 0) {
      this.disconnect();
    }
  }

  private connect(): void {
    this.statusState.set('connecting');
    this.startFallbackTimer();
    this.client = this.factory({
      url: this.url,
      reconnectDelay: RECONNECT_DELAY_MS,
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      beforeConnect: () => {
        const token = this.getToken();
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
        return headers;
      },
      onConnect: () => this.handleConnect(),
      onDisconnect: () => this.handleDisconnect(),
    });
    this.client.activate();
  }

  private disconnect(): void {
    this.clearFallbackTimer();
    const client = this.client;
    this.client = null;
    this.connected = false;
    this.statusState.set('disconnected');
    this.fallbackState.set(false);
    void client?.deactivate();
  }

  private handleConnect(): void {
    this.connected = true;
    this.clearFallbackTimer();
    this.fallbackState.set(false);
    this.statusState.set('connected');
    for (const [topic, entry] of this.topics) {
      // Nối lại: bỏ đăng ký cũ rồi đăng ký lại đúng một lần.
      entry.subscription?.unsubscribe();
      entry.subscription = null;
      this.subscribeTopic(topic, entry);
    }
  }

  private handleDisconnect(): void {
    if (!this.client) {
      return;
    }
    this.connected = false;
    for (const entry of this.topics.values()) {
      entry.subscription = null;
    }
    this.statusState.set('connecting');
    this.startFallbackTimer();
  }

  private subscribeTopic(topic: string, entry: TopicEntry): void {
    if (!this.client) {
      return;
    }
    entry.subscription = this.client.subscribe(topic, (message) => {
      try {
        entry.subject.next(JSON.parse(message.body));
      } catch {
        // Bỏ qua tin nhắn không phải JSON.
      }
    });
  }

  private startFallbackTimer(): void {
    if (this.fallbackTimer !== null) {
      return;
    }
    this.fallbackTimer = setTimeout(() => {
      this.fallbackTimer = null;
      if (!this.connected) {
        this.fallbackState.set(true);
      }
    }, FALLBACK_AFTER_MS);
  }

  private clearFallbackTimer(): void {
    if (this.fallbackTimer !== null) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }
}

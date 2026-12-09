import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StompClientConfig, StompLikeClient } from './realtime-client';
import { FALLBACK_AFTER_MS, StompRealtimeClient } from './stomp-realtime-client';

class FakeClient implements StompLikeClient {
  active = 0;
  subscribeCalls: string[] = [];
  live = new Map<string, (m: { body: string }) => void>();
  activated = 0;
  deactivated = 0;
  headers: Record<string, string>[] = [];
  constructor(readonly config: StompClientConfig) {}
  activate() {
    this.activated++;
  }
  deactivate() {
    this.deactivated++;
  }
  subscribe(destination: string, cb: (m: { body: string }) => void) {
    this.subscribeCalls.push(destination);
    this.live.set(destination, cb);
    return { unsubscribe: () => this.live.delete(destination) };
  }
  /** Mô phỏng một lần (nối lại): beforeConnect rồi onConnect. */
  connect() {
    this.headers.push(this.config.beforeConnect());
    this.config.onConnect();
  }
  drop() {
    this.live.clear();
    this.config.onDisconnect();
  }
}

function setup(token: () => string | undefined = () => 't1') {
  let fake!: FakeClient;
  const client = new StompRealtimeClient('ws://x', token, (config) => (fake = new FakeClient(config)));
  return { client, fake: () => fake };
}

describe('StompRealtimeClient', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('hai watch cùng topic → subscribe một lần; huỷ cả hai → unsubscribe và deactivate', () => {
    const { client, fake } = setup();
    const a = client.watch('/topic/signals').subscribe();
    const b = client.watch('/topic/signals').subscribe();
    fake().connect();
    expect(fake().subscribeCalls).toEqual(['/topic/signals']);
    a.unsubscribe();
    expect(fake().live.size).toBe(1);
    b.unsubscribe();
    expect(fake().live.size).toBe(0);
    expect(fake().deactivated).toBe(1);
    expect(client.status()).toBe('disconnected');
  });

  it('nối lười: chưa watch thì chưa activate', () => {
    const { client } = setup();
    expect(client.status()).toBe('disconnected');
  });

  it('mất kết nối > 5 s → fallback true; nối lại → false và đăng ký lại đúng một lần', () => {
    const { client, fake } = setup();
    client.watch('/topic/signals').subscribe();
    fake().connect();
    expect(client.status()).toBe('connected');
    fake().drop();
    expect(client.status()).toBe('connecting');
    vi.advanceTimersByTime(FALLBACK_AFTER_MS + 1);
    expect(client.fallback()).toBe(true);
    fake().connect();
    expect(client.fallback()).toBe(false);
    expect(client.status()).toBe('connected');
    expect(fake().subscribeCalls).toEqual(['/topic/signals', '/topic/signals']);
    expect(fake().live.size).toBe(1);
  });

  it('nối lại ba lần liên tiếp → vẫn một subscription mỗi topic', () => {
    const { client, fake } = setup();
    client.watch('/topic/a').subscribe();
    client.watch('/topic/b').subscribe();
    fake().connect();
    for (let i = 0; i < 3; i++) {
      fake().drop();
      fake().connect();
    }
    expect(fake().live.size).toBe(2);
  });

  it('beforeConnect lần hai dùng token mới', () => {
    let token = 'old';
    const { client, fake } = setup(() => token);
    client.watch('/topic/a').subscribe();
    fake().connect();
    token = 'new';
    fake().drop();
    fake().connect();
    expect(fake().headers).toEqual([{ Authorization: 'Bearer old' }, { Authorization: 'Bearer new' }]);
  });

  it('chuyển body JSON thành giá trị; bỏ qua body hỏng', () => {
    const { client, fake } = setup();
    const received: unknown[] = [];
    client.watch('/topic/a').subscribe((v) => received.push(v));
    fake().connect();
    const cb = fake().live.get('/topic/a');
    cb?.({ body: '{"x":1}' });
    cb?.({ body: 'not json' });
    expect(received).toEqual([{ x: 1 }]);
  });

  it('watch thêm topic sau khi đã kết nối → đăng ký ngay', () => {
    const { client, fake } = setup();
    client.watch('/topic/a').subscribe();
    fake().connect();
    client.watch('/topic/b').subscribe();
    expect(fake().subscribeCalls).toEqual(['/topic/a', '/topic/b']);
  });
});

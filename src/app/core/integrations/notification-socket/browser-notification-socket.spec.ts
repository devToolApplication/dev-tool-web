import { BrowserNotificationSocket } from './browser-notification-socket';

class FakeSocket {
  sent: string[] = [];
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
  }
  open(): void {
    this.onopen?.();
  }
  receive(message: unknown): void {
    this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) });
  }
  drop(code = 1006): void {
    this.onclose?.({ code });
  }
}

const event = { eventId: 'e1', type: 'x', resource: { kind: 'x', id: '1' } };

function setup() {
  const sockets: FakeSocket[] = [];
  const auth: { token: string | undefined; refreshed: number } = { token: 'token-1', refreshed: 0 };
  const socket = new BrowserNotificationSocket(
    'wss://host/ws',
    () => auth.token,
    async () => {
      auth.refreshed += 1;
      auth.token = 'token-2';
    },
    () => {
      const fake = new FakeSocket();
      sockets.push(fake);
      return fake as unknown as WebSocket;
    },
  );
  const events: unknown[] = [];
  let reconnected = 0;
  socket.events$.subscribe((message) => events.push(message));
  socket.reconnected$.subscribe(() => (reconnected += 1));
  const last = () => sockets[sockets.length - 1] as FakeSocket;
  const ready = () => {
    last().open();
    last().receive({ type: 'ready' });
  };
  return { socket, sockets, auth, events, last, ready, reconnected: () => reconnected };
}

describe('BrowserNotificationSocket', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('gửi auth khi mở, chỉ connected sau ready', () => {
    const t = setup();
    t.socket.start();
    expect(t.socket.status()).toBe('connecting');
    t.last().open();
    expect(t.last().sent).toEqual([JSON.stringify({ type: 'auth', token: 'token-1' })]);
    expect(t.socket.status()).toBe('connecting');
    t.last().receive({ type: 'ready' });
    expect(t.socket.status()).toBe('connected');
  });

  it('start hai lần chỉ có một kết nối', () => {
    const t = setup();
    t.socket.start();
    t.socket.start();
    expect(t.sockets).toHaveLength(1);
  });

  it('nối lại sau 1, 2, 5, 10, 30 giây rồi giữ 30; ready đặt lại giãn cách', () => {
    const t = setup();
    t.socket.start();
    for (const delay of [1000, 2000, 5000, 10000, 30000, 30000]) {
      const count = t.sockets.length;
      t.last().drop();
      expect(t.socket.status()).toBe('disconnected');
      vi.advanceTimersByTime(delay - 1);
      expect(t.sockets).toHaveLength(count);
      vi.advanceTimersByTime(1);
      expect(t.sockets).toHaveLength(count + 1);
    }
    t.ready();
    t.last().drop();
    const count = t.sockets.length;
    vi.advanceTimersByTime(1000);
    expect(t.sockets).toHaveLength(count + 1);
  });

  it('4401 thì làm mới token rồi mới nối lại', async () => {
    const t = setup();
    t.socket.start();
    t.ready();
    t.last().drop(4401);
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.auth.refreshed).toBe(1);
    t.last().open();
    expect(t.last().sent).toEqual([JSON.stringify({ type: 'auth', token: 'token-2' })]);
  });

  it('4403 thì forbidden và không nối lại', () => {
    const t = setup();
    t.socket.start();
    t.last().open();
    t.last().drop(4403);
    expect(t.socket.status()).toBe('forbidden');
    vi.advanceTimersByTime(600_000);
    t.socket.start();
    expect(t.sockets).toHaveLength(1);
  });

  it('phát event, bỏ qua message hỏng; reconnected$ không phát ở lần đầu', () => {
    const t = setup();
    t.socket.start();
    t.ready();
    expect(t.reconnected()).toBe(0);
    t.last().receive('not json');
    t.last().receive(null);
    t.last().receive({ type: 'event', source: 's' });
    t.last().receive({ type: 'other', event });
    t.last().receive({ type: 'event', source: 's', notificationId: 'n1', event });
    expect(t.events).toEqual([{ source: 's', notificationId: 'n1', event }]);
    t.last().drop();
    vi.advanceTimersByTime(1000);
    t.ready();
    expect(t.reconnected()).toBe(1);
  });

  it('stop không nối lại', () => {
    const t = setup();
    t.socket.start();
    const first = t.last();
    t.socket.stop();
    expect(first.closed).toBe(true);
    first.drop();
    vi.advanceTimersByTime(600_000);
    expect(t.sockets).toHaveLength(1);
    expect(t.socket.status()).toBe('disconnected');
  });

  it('không có token (tắt đăng nhập) thì không nối', () => {
    const t = setup();
    t.auth.token = undefined;
    t.socket.start();
    expect(t.sockets).toHaveLength(0);
  });

  it('lần nối đầu hỏng rồi mới ready: vẫn báo reconnected$ để tải lại phần lỡ', () => {
    const t = setup();
    t.socket.start();
    t.last().drop();
    vi.advanceTimersByTime(1000);
    t.ready();
    expect(t.reconnected()).toBe(1);
  });

  it('4401 sau khi đã ready: làm mới ngay; 4401 lặp lại thì giãn cách', async () => {
    const t = setup();
    t.socket.start();
    t.ready();
    t.last().drop(4401);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.auth.refreshed).toBe(1);
    expect(t.sockets).toHaveLength(2);
    t.last().drop(4401);
    await vi.advanceTimersByTimeAsync(1999);
    expect(t.sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.sockets).toHaveLength(3);
  });
});

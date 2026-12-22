import { signal } from '@angular/core';
import { Subject } from 'rxjs';

import type { ToolEventMessage } from '../../notifications/tool-event.model';
import type { NotificationSocket, SocketStatus } from './notification-socket';

export const RECONNECT_DELAYS_MS = [1000, 2000, 5000, 10000, 30000] as const;

/** Mã đóng của `core-websocket`. */
const UNAUTHORIZED = 4401;
const FORBIDDEN = 4403;

/** Một kết nối cho cả app: xác thực bằng tin đầu tiên, tự nối lại có giãn cách. */
export class BrowserNotificationSocket implements NotificationSocket {
  private readonly statusState = signal<SocketStatus>('disconnected');
  private readonly eventStream = new Subject<ToolEventMessage>();
  private readonly reconnectedStream = new Subject<void>();
  private socket: WebSocket | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private started = false;
  private hasBeenReady = false;

  readonly status = this.statusState.asReadonly();
  readonly events$ = this.eventStream.asObservable();
  readonly reconnected$ = this.reconnectedStream.asObservable();

  constructor(
    private readonly url: string,
    private readonly getToken: () => string | undefined,
    private readonly refreshToken: () => Promise<unknown>,
    private readonly createSocket: (url: string) => WebSocket,
  ) {}

  start(): void {
    // Không có token nghĩa là đăng nhập đang tắt: server cũng sẽ từ chối.
    if (this.started || !this.getToken()) {
      return;
    }
    this.started = true;
    this.connect();
  }

  stop(): void {
    this.started = false;
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    this.statusState.set('disconnected');
  }

  private connect(): void {
    this.statusState.set('connecting');
    const socket = this.createSocket(this.url);
    this.socket = socket;
    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token: this.getToken() }));
    socket.onmessage = (message) => this.handle(String(message.data));
    socket.onclose = (event) => {
      if (this.socket === socket) {
        this.handleClose(event.code);
      }
    };
  }

  private handle(data: string): void {
    const message = parse(data);
    if (message?.type === 'ready') {
      // attempt > 0: lần nối đầu đã hỏng, app có thể đã lỡ dữ liệu.
      const missedEvents = this.hasBeenReady || this.attempt > 0;
      this.attempt = 0;
      this.statusState.set('connected');
      if (missedEvents) {
        this.reconnectedStream.next();
      }
      this.hasBeenReady = true;
      return;
    }
    if (message?.type === 'event' && message.source && message.event?.resource) {
      const { source, notificationId, event } = message;
      this.eventStream.next({ source, ...(notificationId ? { notificationId } : {}), event });
    }
  }

  private handleClose(code: number): void {
    this.socket = null;
    if (code === FORBIDDEN) {
      // `started` giữ nguyên true: gọi start() lại cũng không nối nữa.
      this.statusState.set('forbidden');
      return;
    }
    this.statusState.set('disconnected');
    // Token vừa hết hạn: làm mới ngay, để request HTTP khác không kịp dùng token cũ.
    const delay =
      code === UNAUTHORIZED && this.attempt === 0
        ? 0
        : RECONNECT_DELAYS_MS[Math.min(this.attempt, RECONNECT_DELAYS_MS.length - 1)];
    this.attempt += 1;
    this.retryTimer = setTimeout(() => void this.retry(code), delay);
  }

  private async retry(closeCode: number): Promise<void> {
    this.retryTimer = null;
    if (closeCode === UNAUTHORIZED) {
      // Làm mới hỏng thì vẫn nối lại theo giãn cách; phiên chết hẳn do interceptor HTTP xử lý.
      await this.refreshToken().catch(() => undefined);
    }
    if (this.started) {
      this.connect();
    }
  }
}

type Incoming = Partial<ToolEventMessage> & { type?: string };

function parse(data: string): Incoming | null {
  try {
    const value: unknown = JSON.parse(data);
    return typeof value === 'object' && value !== null ? (value as Incoming) : null;
  } catch {
    return null;
  }
}

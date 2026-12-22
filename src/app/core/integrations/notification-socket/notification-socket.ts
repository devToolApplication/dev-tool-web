import { InjectionToken, Signal } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ToolEventMessage } from '../../notifications/tool-event.model';

export type SocketStatus = 'connected' | 'connecting' | 'disconnected' | 'forbidden';

export interface NotificationSocket {
  readonly status: Signal<SocketStatus>;
  readonly events$: Observable<ToolEventMessage>;
  /** Mỗi lần `ready` sau lần đầu: nơi nhận tải lại để bù phần lỡ. */
  readonly reconnected$: Observable<void>;
  start(): void;
  stop(): void;
}

export const NOTIFICATION_SOCKET = new InjectionToken<NotificationSocket>('NOTIFICATION_SOCKET');
export const WEB_SOCKET_FACTORY = new InjectionToken<(url: string) => WebSocket>('WEB_SOCKET_FACTORY');

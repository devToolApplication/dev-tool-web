import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { NOTIFICATION_SOCKET } from '../integrations/notification-socket/notification-socket';
import type { ToolEvent } from './tool-event.model';

export const REFRESH_WINDOW_MS = 500;

@Injectable({ providedIn: 'root' })
export class ResourceRefreshService {
  private readonly socket = inject(NOTIFICATION_SOCKET);

  /**
   * Báo màn hình tải lại: gom sự kiện khớp trong 500 ms kể từ sự kiện đầu (dòng liên tục vẫn phát đều).
   * Khi nối lại phát `[]`. Truyền `id` mà nó trả `null` (chưa chọn gì) thì không khớp sự kiện nào.
   */
  watch(kind: string, id?: () => string | null): Observable<readonly ToolEvent[]> {
    return new Observable((subscriber) => {
      let batch: ToolEvent[] = [];
      let timer: ReturnType<typeof setTimeout> | null = null;
      let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
      const events = this.socket.events$.subscribe(({ event }) => {
        if (event.resource.kind === kind && (!id || event.resource.id === id())) {
          batch.push(event);
          timer ??= setTimeout(() => {
            const collected = batch;
            batch = [];
            timer = null;
            subscriber.next(collected);
          }, REFRESH_WINDOW_MS);
        }
      });
      // Phát riêng, không gộp vào lô sự kiện: nơi nhận cần biết là đã có khoảng lỡ.
      const reconnects = this.socket.reconnected$.subscribe(() => {
        reconnectTimer ??= setTimeout(() => {
          reconnectTimer = null;
          subscriber.next([]);
        }, REFRESH_WINDOW_MS);
      });
      return () => {
        events.unsubscribe();
        reconnects.unsubscribe();
        for (const pending of [timer, reconnectTimer]) {
          if (pending !== null) {
            clearTimeout(pending);
          }
        }
      };
    });
  }
}

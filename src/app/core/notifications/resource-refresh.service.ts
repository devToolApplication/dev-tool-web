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
      const schedule = () => {
        timer ??= setTimeout(() => {
          const events = batch;
          batch = [];
          timer = null;
          subscriber.next(events);
        }, REFRESH_WINDOW_MS);
      };
      const events = this.socket.events$.subscribe(({ event }) => {
        if (event.resource.kind === kind && (!id || event.resource.id === id())) {
          batch.push(event);
          schedule();
        }
      });
      const reconnects = this.socket.reconnected$.subscribe(schedule);
      return () => {
        events.unsubscribe();
        reconnects.unsubscribe();
        if (timer !== null) {
          clearTimeout(timer);
        }
      };
    });
  }
}

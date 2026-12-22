import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { map, of, switchMap, timer } from 'rxjs';

import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { formatNotificationTitle } from '@core/notifications/notification.model';
import type { NotificationItem } from '@core/notifications/notification.model';
import { NotificationStore } from '@core/notifications/notification.store';

/** Đủ lâu để lần nối lại khi token hết hạn không làm chuông nhấp nháy. */
const OFFLINE_MARK_DELAY_MS = 5000;

/** Chuông trên header: số chưa đọc và danh sách thông báo. */
@Component({
  selector: 'app-notification-bell',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.css',
})
export class NotificationBellComponent implements OnInit {
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  readonly store = inject(NotificationStore);
  private readonly socket = inject(NOTIFICATION_SOCKET);

  readonly open = signal(false);
  readonly forbidden = computed(() => this.socket.status() === 'forbidden');
  readonly offline = computed(() => this.socket.status() !== 'connected');
  /** Mất kết nối đủ lâu để báo ngay trên chuông. */
  readonly stale = toSignal(
    toObservable(this.offline).pipe(
      switchMap((offline) =>
        offline ? timer(OFFLINE_MARK_DELAY_MS).pipe(map(() => true)) : of(false),
      ),
    ),
    { initialValue: false },
  );
  readonly badge = computed(() => {
    const count = this.store.unreadCount();
    if (count <= 0) return '';
    return count > 99 ? '99+' : String(count);
  });
  readonly rows = computed(() =>
    this.store.items().map((item) => ({
      item,
      title: formatNotificationTitle(this.i18n.t(item.titleKey), item.params),
    })),
  );

  ngOnInit(): void {
    this.store.start();
  }

  openDrawer(): void {
    this.open.set(true);
    this.store.loadFirstPage();
  }

  select(item: NotificationItem): void {
    this.store.markRead(item.id);
    if (item.link) {
      this.open.set(false);
      void this.router.navigateByUrl(item.link);
    }
  }
}

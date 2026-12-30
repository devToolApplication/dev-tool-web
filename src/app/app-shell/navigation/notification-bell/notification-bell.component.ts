import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { ActionItemStore } from '@core/notifications/action-items/action-item.store';
import type { ActionItem } from '@core/notifications/action-items/action-item.model';
import type { NotificationItem } from '@core/notifications/notification.model';
import { NotificationStore } from '@core/notifications/notification.store';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, of, switchMap, timer } from 'rxjs';

const OFFLINE_MARK_DELAY_MS = 5000;
type NotificationTab = 'todo' | 'history';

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
  readonly actionItems = inject(ActionItemStore);
  private readonly socket = inject(NOTIFICATION_SOCKET);
  readonly open = signal(false);
  readonly tab = signal<NotificationTab>('todo');
  readonly forbidden = computed(() => this.socket.status() === 'forbidden');
  readonly offline = computed(() => this.socket.status() !== 'connected');
  readonly stale = toSignal(toObservable(this.offline).pipe(switchMap((value) => value ? timer(OFFLINE_MARK_DELAY_MS).pipe(map(() => true)) : of(false))), { initialValue: false });
  readonly badge = computed(() => {
    const count = this.actionItems.count();
    return count <= 0 ? '' : count > 99 ? '99+' : String(count);
  });
  readonly ariaLabel = computed(() => {
    if (this.stale()) return this.i18n.t('notification.openOffline');
    const count = this.actionItems.count();
    return count ? this.i18n.t('notification.openWithCount').replace('{count}', this.badge()) : this.i18n.t('notification.open');
  });

  ngOnInit(): void {
    this.store.start();
    this.actionItems.start();
  }

  openDrawer(): void {
    this.open.set(true);
    this.tab.set('todo');
    this.actionItems.reload();
    this.store.loadFirstPage();
  }

  selectAction(item: ActionItem): void {
    this.open.set(false);
    void this.router.navigateByUrl(item.link);
  }

  selectNotification(item: NotificationItem): void {
    this.store.markRead(item.id);
    if (item.link) {
      this.open.set(false);
      void this.router.navigateByUrl(item.link);
    }
  }
}

import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { I18nService } from '../i18n/i18n.service';
import { extractErrorMessage } from '../http/error-message';
import { NOTIFICATION_SOCKET } from '../integrations/notification-socket/notification-socket';
import { NotificationApiService } from './notification-api.service';
import { formatNotificationTitle } from './notification.model';
import type { NotificationItem } from './notification.model';
import { ToastService } from './toast.service';
import type { ToolEventMessage } from './tool-event.model';

export const NOTIFICATION_PAGE_SIZE = 20;

/** Thông báo dùng chung toàn app. */
@Injectable({ providedIn: 'root' })
export class NotificationStore {
  private readonly api = inject(NotificationApiService);
  private readonly socket = inject(NOTIFICATION_SOCKET);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly countState = signal(0);
  private readonly itemsState = signal<readonly NotificationItem[]>([]);
  private readonly totalState = signal(0);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private started = false;
  private listLoaded = false;

  readonly unreadCount = this.countState.asReadonly();
  readonly items = this.itemsState.asReadonly();
  readonly isLoading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly hasMore = computed(() => this.itemsState().length < this.totalState());

  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.socket.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.receive(message));
    this.socket.reconnected$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.refreshCount();
      if (this.listLoaded) {
        this.loadFirstPage();
      }
    });
    this.socket.start();
    this.refreshCount();
  }

  loadFirstPage(): void {
    this.listLoaded = true;
    this.load(0);
  }

  loadMore(): void {
    if (!this.loadingState() && this.hasMore()) {
      this.load(Math.floor(this.itemsState().length / NOTIFICATION_PAGE_SIZE));
    }
  }

  markRead(id: string): void {
    const item = this.itemsState().find((each) => each.id === id);
    if (!item || item.read) {
      return;
    }
    this.setRead((each) => each.id === id, true);
    this.countState.update((count) => Math.max(0, count - 1));
    this.api
      .markRead(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error: unknown) => {
          this.setRead((each) => each.id === id, false);
          this.reportMarkFailure(error);
        },
      });
  }

  markAllRead(): void {
    this.api
      .markAllRead()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.setRead(() => true, true);
          this.countState.set(0);
        },
        error: (error: unknown) => this.reportMarkFailure(error),
      });
  }

  private receive({ source, notificationId, event }: ToolEventMessage): void {
    const notice = event.notify;
    if (!notice || !notificationId || this.itemsState().some((each) => each.id === notificationId)) {
      return;
    }
    const item: NotificationItem = {
      id: notificationId,
      source,
      type: event.type,
      resource: event.resource,
      severity: notice.severity,
      titleKey: notice.titleKey,
      params: notice.params ?? {},
      link: notice.link ?? null,
      createdAt: new Date(),
      read: false,
    };
    this.itemsState.update((items) => [item, ...items]);
    this.totalState.update((total) => total + 1);
    this.countState.update((count) => count + 1);
    if (notice.severity !== 'info') {
      const title = formatNotificationTitle(this.i18n.t(notice.titleKey), item.params);
      if (item.link) {
        this.toast[notice.severity](title, undefined, { text: 'notification.view', url: item.link });
      } else {
        this.toast[notice.severity](title);
      }
    }
  }

  private load(page: number): void {
    this.loadingState.set(true);
    this.errorState.set(null);
    this.api
      .list(page, NOTIFICATION_PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          const kept = page === 0 ? [] : this.itemsState();
          const known = new Set(kept.map((each) => each.id));
          this.itemsState.set([...kept, ...result.items.filter((each) => !known.has(each.id))]);
          this.totalState.set(result.totalElements);
          this.loadingState.set(false);
        },
        error: (error: unknown) => {
          this.errorState.set(extractErrorMessage(error) ?? 'notification.loadFailed');
          this.loadingState.set(false);
        },
      });
  }

  private refreshCount(): void {
    this.api
      .unreadCount()
      .pipe(takeUntilDestroyed(this.destroyRef))
      // Số trên chuông chỉ là phụ: lỗi thì giữ số cũ, mở drawer sẽ thấy lỗi thật.
      .subscribe({ next: (count) => this.countState.set(count), error: () => undefined });
  }

  private setRead(match: (item: NotificationItem) => boolean, read: boolean): void {
    this.itemsState.update((items) =>
      items.map((each) => (match(each) ? { ...each, read } : each)),
    );
  }

  private reportMarkFailure(error: unknown): void {
    this.toast.error(extractErrorMessage(error) ?? 'notification.markReadFailed');
    this.refreshCount();
  }
}

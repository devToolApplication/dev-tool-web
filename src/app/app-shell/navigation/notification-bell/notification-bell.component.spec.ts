import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import type { SocketStatus } from '@core/integrations/notification-socket/notification-socket';
import { ActionItemStore } from '@core/notifications/action-items/action-item.store';
import type { ActionItem } from '@core/notifications/action-items/action-item.model';
import type { NotificationItem } from '@core/notifications/notification.model';
import { NotificationStore } from '@core/notifications/notification.store';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AppShellModule } from '../../app-shell.module';
import { NotificationBellComponent } from './notification-bell.component';

const action: ActionItem = { id: 'n1', title: 'Novel one', review: 7, done: 25, total: 1622, link: '/novel-translate/novels/n1?status=NEEDS_REVIEW' };
const notification: NotificationItem = {
  id: 'h1', source: 's', type: 't', resource: { kind: 'k', id: '1' }, severity: 'success',
  titleKey: 'notification.translation.finished', params: { chapter: '12' },
  link: '/novel-translate/novels/n1', createdAt: new Date(), read: false,
};

function setup(available = true) {
  const store = {
    unreadCount: signal(0), items: signal<readonly NotificationItem[]>([]), isLoading: signal(false),
    error: signal<string | null>(null), hasMore: signal(false), start: vi.fn(), loadFirstPage: vi.fn(),
    loadMore: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn(),
  };
  const actionItems = {
    available: signal(available), count: signal(1), items: signal<readonly ActionItem[]>([action]),
    novelTitles: signal<ReadonlyMap<string, string>>(new Map([['n1', 'Novel one']])),
    isLoading: signal(false), error: signal<string | null>(null), start: vi.fn(), reload: vi.fn(),
  };
  const status = signal<SocketStatus>('connected');
  TestBed.configureTestingModule({
    imports: [AppShellModule],
    providers: [
      ...provideSharedTesting(),
      { provide: NotificationStore, useValue: store },
      { provide: ActionItemStore, useValue: actionItems },
      { provide: NOTIFICATION_SOCKET, useValue: { status } },
    ],
  });
  const fixture = TestBed.createComponent(NotificationBellComponent);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const overlay = () => document.querySelector<HTMLElement>('.app-drawer');
  const bell = () => host.querySelector<HTMLButtonElement>('button[aria-label]');
  const open = () => { bell()?.click(); fixture.detectChanges(); };
  return { fixture, host, store, actionItems, status, bell, open, overlay };
}

describe('NotificationBellComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('uses the action count for its badge and unread count for a separate dot', () => {
    const t = setup();
    expect(t.actionItems.start).toHaveBeenCalledOnce();
    expect(t.bell()?.getAttribute('aria-label')).toBe('Mở thông báo, 1 việc cần làm');
    expect(t.host.querySelector('.bell__badge')?.textContent?.trim()).toBe('1');
    expect(t.host.querySelector('.bell__unread')).toBeNull();
    t.store.unreadCount.set(2);
    t.actionItems.count.set(100);
    t.fixture.detectChanges();
    expect(t.host.querySelector('.bell__badge')?.textContent?.trim()).toBe('99+');
    expect(t.host.querySelector('.bell__unread')).not.toBeNull();
  });

  it('opens at to-do and reloads action items; selecting one closes and navigates', () => {
    const t = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    t.open();
    expect(t.actionItems.reload).toHaveBeenCalledOnce();
    expect(t.overlay()?.querySelector('app-action-item-list')).not.toBeNull();
    expect(t.overlay()?.textContent).not.toContain('Đọc tất cả');
    t.overlay()?.querySelector<HTMLButtonElement>('.action-items__row')?.click();
    t.fixture.detectChanges();
    expect(navigate).toHaveBeenCalledWith(action.link);
    expect(t.overlay()).toBeNull();
  });

  it('shows only history when to-do is unavailable', () => {
    const t = setup(false);
    t.open();
    expect(t.overlay()?.querySelector('[role="tablist"]')).toBeNull();
    expect(t.overlay()?.querySelector('app-notification-history')).not.toBeNull();
  });

  it('keeps notification history actions and offline state', () => {
    const t = setup();
    t.store.items.set([notification]);
    t.store.unreadCount.set(1);
    t.open();
    t.overlay()?.querySelector<HTMLButtonElement>('[role="tab"][id="app-tab-history"]')?.click();
    t.fixture.detectChanges();
    const readAll = t.overlay()?.querySelector<HTMLButtonElement>('.app-drawer__actions button');
    expect(readAll?.textContent).toContain('Đọc tất cả');
    readAll?.click();
    expect(t.store.markAllRead).toHaveBeenCalledOnce();
    expect(t.overlay()?.textContent).toContain('Đã dịch xong chương 12');
    t.status.set('disconnected');
    t.fixture.detectChanges();
    expect(t.overlay()?.textContent).toContain('Mất kết nối');
  });
});

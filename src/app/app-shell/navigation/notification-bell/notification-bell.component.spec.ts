import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import type { SocketStatus } from '@core/integrations/notification-socket/notification-socket';
import type { NotificationItem } from '@core/notifications/notification.model';
import { NotificationStore } from '@core/notifications/notification.store';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AppShellModule } from '../../app-shell.module';
import { NotificationBellComponent } from './notification-bell.component';

const item = (over: Partial<NotificationItem> = {}): NotificationItem => ({
  id: 'n1',
  source: 's',
  type: 't',
  resource: { kind: 'k', id: '1' },
  severity: 'success',
  titleKey: 'notification.translation.finished',
  params: { chapter: '12' },
  link: '/novel-translate/novels/1',
  createdAt: new Date('2026-12-22T01:00:00Z'),
  read: false,
  ...over,
});

function setup() {
  const store = {
    unreadCount: signal(0),
    items: signal<readonly NotificationItem[]>([]),
    isLoading: signal(false),
    error: signal<string | null>(null),
    hasMore: signal(false),
    start: vi.fn(),
    loadFirstPage: vi.fn(),
    loadMore: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  };
  const status = signal<SocketStatus>('connected');
  TestBed.configureTestingModule({
    imports: [AppShellModule],
    providers: [
      ...provideSharedTesting(),
      { provide: NotificationStore, useValue: store },
      { provide: NOTIFICATION_SOCKET, useValue: { status } },
    ],
  });
  const fixture = TestBed.createComponent(NotificationBellComponent);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const bell = () => host.querySelector<HTMLButtonElement>('button[aria-label]');
  const openDrawer = () => {
    bell()?.click();
    fixture.detectChanges();
  };
  const overlay = () => document.querySelector('.app-drawer') as HTMLElement | null;
  const badge = () => host.querySelector('.bell__badge')?.textContent?.trim();
  return { fixture, store, status, host, bell, openDrawer, overlay, badge };
}

describe('NotificationBellComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('khởi động store; nút có aria-label; badge ẩn khi 0, hiện số, 99+', () => {
    const t = setup();
    expect(t.store.start).toHaveBeenCalled();
    expect(t.bell()?.getAttribute('aria-label')).toBe('Mở thông báo');
    expect(t.badge()).toBeUndefined();
    t.store.unreadCount.set(7);
    t.fixture.detectChanges();
    expect(t.badge()).toBe('7');
    t.store.unreadCount.set(100);
    t.fixture.detectChanges();
    expect(t.badge()).toBe('99+');
  });

  it('bấm chuông mở drawer và tải trang đầu; rỗng, đang tải, lỗi có thử lại', () => {
    const t = setup();
    t.openDrawer();
    expect(t.store.loadFirstPage).toHaveBeenCalledTimes(1);
    expect(t.overlay()?.querySelector('app-empty-state')?.textContent).toContain('Chưa có thông báo');
    t.store.isLoading.set(true);
    t.fixture.detectChanges();
    expect(t.overlay()?.querySelector('app-loading-skeleton')).not.toBeNull();
    t.store.isLoading.set(false);
    t.store.error.set('hỏng');
    t.fixture.detectChanges();
    const error = t.overlay()?.querySelector('app-error-state');
    expect(error?.textContent).toContain('hỏng');
    error?.querySelector('button')?.click();
    expect(t.store.loadFirstPage).toHaveBeenCalledTimes(2);
  });

  it('bấm một mục (chuột hoặc Enter): đọc, đóng drawer, đi tới link', () => {
    const t = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    t.store.items.set([item(), item({ id: 'n2', link: null, read: true })]);
    t.openDrawer();
    const rows = () => Array.from(t.overlay()?.querySelectorAll<HTMLElement>('.bell__item') ?? []);
    expect(rows()[0]?.textContent).toContain('Đã dịch xong chương 12');
    expect(rows()[0]?.textContent).toContain('Mới');
    expect(rows()[1]?.textContent).not.toContain('Mới');
    rows()[1]?.click();
    expect(t.store.markRead).toHaveBeenLastCalledWith('n2');
    expect(navigate).not.toHaveBeenCalled();
    rows()[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    t.fixture.detectChanges();
    expect(t.store.markRead).toHaveBeenLastCalledWith('n1');
    expect(navigate).toHaveBeenCalledWith('/novel-translate/novels/1');
    expect(t.overlay()).toBeNull();
  });

  it('đọc tất cả và xem thêm', () => {
    const t = setup();
    t.store.items.set([item()]);
    t.store.unreadCount.set(1);
    t.store.hasMore.set(true);
    t.openDrawer();
    const press = (text: string) =>
      Array.from(t.overlay()?.querySelectorAll('button') ?? [])
        .find((button) => button.textContent?.includes(text))
        ?.click();
    press('Đọc tất cả');
    press('Xem thêm');
    expect(t.store.markAllRead).toHaveBeenCalled();
    expect(t.store.loadMore).toHaveBeenCalled();
  });

  it('mất kết nối: có chỉ báo trong drawer; forbidden: không có chuông', () => {
    const t = setup();
    t.openDrawer();
    expect(t.overlay()?.textContent).not.toContain('Mất kết nối');
    t.status.set('disconnected');
    t.fixture.detectChanges();
    expect(t.overlay()?.textContent).toContain('Mất kết nối');
    t.status.set('forbidden');
    t.fixture.detectChanges();
    expect(t.bell()).toBeNull();
  });

  it('mất kết nối quá 5 giây: chuông có dấu báo và đổi aria-label; nối lại thì hết', () => {
    vi.useFakeTimers();
    try {
      const t = setup();
      t.status.set('disconnected');
      t.fixture.detectChanges();
      vi.advanceTimersByTime(4999);
      t.fixture.detectChanges();
      expect(t.host.querySelector('.bell__offline')).toBeNull();
      vi.advanceTimersByTime(1);
      t.fixture.detectChanges();
      expect(t.host.querySelector('.bell__offline')).not.toBeNull();
      expect(t.bell()?.getAttribute('aria-label')).toBe('Mở thông báo (mất kết nối)');
      t.status.set('connected');
      t.fixture.detectChanges();
      expect(t.host.querySelector('.bell__offline')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

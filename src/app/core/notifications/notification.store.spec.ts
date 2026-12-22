import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';

import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '../integrations/notification-socket/notification-socket';
import { NotificationApiService } from './notification-api.service';
import type { NotificationItem } from './notification.model';
import { NotificationStore } from './notification.store';
import { ToastService } from './toast.service';
import type { ToolEventMessage } from './tool-event.model';

const item = (id: string, read = false): NotificationItem => ({
  id,
  source: 's',
  type: 't',
  resource: { kind: 'k', id: '1' },
  severity: 'info',
  titleKey: 'notification.x',
  params: {},
  link: null,
  createdAt: null,
  read,
});

const page = (items: NotificationItem[], totalElements = items.length) =>
  of({ items, page: 0, size: 20, totalElements, totalPages: 1, counts: null });

const live = (severity: 'info' | 'success' | 'error', id = 'n1'): ToolEventMessage => ({
  source: 's',
  notificationId: id,
  event: {
    eventId: id,
    type: 't',
    resource: { kind: 'k', id: '1' },
    notify: { severity, titleKey: 'notification.x', params: { chapter: '12' } },
  },
});

describe('NotificationStore', () => {
  let events: Subject<ToolEventMessage>;
  let reconnected: Subject<void>;
  let socket: { events$: unknown; reconnected$: unknown; start: ReturnType<typeof vi.fn> };
  let api: Record<'list' | 'unreadCount' | 'markRead' | 'markAllRead', ReturnType<typeof vi.fn>>;
  let toast: Record<'success' | 'error' | 'info', ReturnType<typeof vi.fn>>;

  const make = () => {
    const store = TestBed.inject(NotificationStore);
    store.start();
    return store;
  };

  beforeEach(() => {
    events = new Subject();
    reconnected = new Subject();
    socket = { events$: events, reconnected$: reconnected, start: vi.fn() };
    api = {
      list: vi.fn(() => page([item('a'), item('b', true)])),
      unreadCount: vi.fn(() => of(1)),
      markRead: vi.fn(() => of({})),
      markAllRead: vi.fn(() => of({})),
    };
    toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: NOTIFICATION_SOCKET, useValue: socket },
        { provide: NotificationApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useValue: { t: () => 'Chương {chapter}' } },
      ],
    });
  });

  it('start một lần: mở socket, tải số chưa đọc', () => {
    const store = make();
    store.start();
    expect(socket.start).toHaveBeenCalledTimes(1);
    expect(api.unreadCount).toHaveBeenCalledTimes(1);
    expect(store.unreadCount()).toBe(1);
  });

  it('sự kiện có notify: tăng số, chèn đầu, toast success/error đã thay tham số, không toast info', () => {
    const store = make();
    store.loadFirstPage();
    events.next(live('success', 'n1'));
    events.next(live('success', 'n1'));
    events.next(live('error', 'n2'));
    events.next(live('info', 'n3'));
    expect(store.unreadCount()).toBe(4);
    expect(store.items().map((each) => each.id)).toEqual(['n3', 'n2', 'n1', 'a', 'b']);
    expect(toast.success).toHaveBeenCalledWith('Chương 12');
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Chương 12');
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('sự kiện không notify thì bỏ qua', () => {
    const store = make();
    events.next({ source: 's', event: { eventId: 'e', type: 't', resource: { kind: 'k', id: '1' } } });
    expect(store.unreadCount()).toBe(1);
    expect(store.items()).toEqual([]);
  });

  it('nối lại: tải lại số chưa đọc, và danh sách nếu đã mở', () => {
    make();
    reconnected.next();
    expect(api.unreadCount).toHaveBeenCalledTimes(2);
    expect(api.list).not.toHaveBeenCalled();
    TestBed.inject(NotificationStore).loadFirstPage();
    reconnected.next();
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('tải thêm: trang kế, bỏ trùng, hasMore', () => {
    const first = Array.from({ length: 20 }, (_, i) => item(`i${i}`));
    api.list.mockReturnValueOnce(page(first, 21));
    api.list.mockReturnValueOnce(page([item('i19'), item('i20')], 21));
    const store = make();
    store.loadFirstPage();
    expect(store.hasMore()).toBe(true);
    store.loadMore();
    expect(api.list).toHaveBeenLastCalledWith(1, 20);
    expect(store.items()).toHaveLength(21);
    expect(store.hasMore()).toBe(false);
  });

  it('markRead hai lần chỉ giảm một; markAllRead về 0', () => {
    api.unreadCount.mockReturnValue(of(2));
    const store = make();
    store.loadFirstPage();
    store.markRead('a');
    store.markRead('a');
    expect(store.unreadCount()).toBe(1);
    expect(api.markRead).toHaveBeenCalledTimes(1);
    store.markAllRead();
    expect(store.unreadCount()).toBe(0);
    expect(store.items().every((each) => each.read)).toBe(true);
  });

  it('lỗi tải danh sách: error, không có dữ liệu giả', () => {
    api.list.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503, error: { errorMessage: 'hỏng' } })),
    );
    const store = make();
    store.loadFirstPage();
    expect(store.error()).toBe('hỏng');
    expect(store.items()).toEqual([]);
    expect(store.isLoading()).toBe(false);
  });

  it('markRead lỗi: tải lại số chưa đọc và báo lỗi', () => {
    api.markRead.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const store = make();
    store.loadFirstPage();
    store.markRead('a');
    expect(api.unreadCount).toHaveBeenCalledTimes(2);
    expect(store.items()[0]?.read).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('notification.markReadFailed');
  });

  it('toast của thông báo có link thì kèm link', () => {
    make();
    const message = live('success', 'n9');
    events.next({ ...message, event: { ...message.event, notify: { severity: 'success', titleKey: 'notification.x', link: '/a/1' } } });
    expect(toast.success).toHaveBeenCalledWith('Chương {chapter}', undefined, { text: 'notification.view', url: '/a/1' });
  });
});

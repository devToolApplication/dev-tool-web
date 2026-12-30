import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { KeycloakService } from '@core/auth/keycloak.service';
import { PermissionService } from '@core/auth/permission.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { ActionItemStore } from '@core/notifications/action-items/action-item.store';
import { NotificationStore } from '@core/notifications/notification.store';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it, vi } from 'vitest';
import { AppShellModule } from '../../app-shell.module';
import { BaseLayoutComponent } from './base.layout';

function setup() {
  TestBed.configureTestingModule({
    imports: [AppShellModule],
    providers: [
      ...provideSharedTesting(),
      { provide: NotificationStore, useValue: { unreadCount: () => 0, items: () => [], isLoading: () => false, error: () => null, hasMore: () => false, start: vi.fn() } },
      { provide: ActionItemStore, useValue: { items: () => [], count: () => 0, novelTitles: () => new Map(), isLoading: () => false, error: () => null, available: () => false, start: vi.fn(), reload: vi.fn() } },
      { provide: NOTIFICATION_SOCKET, useValue: { status: () => 'connected' } },
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: KeycloakService, useValue: { userInfo: {}, logout: vi.fn() } },
    ],
  });
  const f = TestBed.createComponent(BaseLayoutComponent);
  f.detectChanges();
  return f;
}

const key = (opts: KeyboardEventInit, target?: HTMLElement) => {
  const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...opts });
  (target ?? document.body).dispatchEvent(ev);
  return ev;
};

describe('BaseLayoutComponent', () => {
  it('Ctrl K mở palette, Ctrl K lần nữa đóng', () => {
    const f = setup();
    const c = f.componentInstance;
    const ev = key({ key: 'k', ctrlKey: true });
    expect(ev.defaultPrevented).toBe(true);
    expect(c.paletteOpen()).toBe(true);
    key({ key: 'k', ctrlKey: true });
    expect(c.paletteOpen()).toBe(false);
  });

  it('⌘K cũng mở', () => {
    const f = setup();
    key({ key: 'K', metaKey: true });
    expect(f.componentInstance.paletteOpen()).toBe(true);
  });

  it('không bắt Ctrl K khi đang gõ trong ô nhập khác', () => {
    const f = setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    key({ key: 'k', ctrlKey: true }, input);
    expect(f.componentInstance.paletteOpen()).toBe(false);
    input.remove();
  });

  it('chọn kết quả → đóng palette và điều hướng', async () => {
    const f = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    f.componentInstance.openPalette();
    f.componentInstance.onPick({ id: 'x', label: 'X', group: 'G', route: '/trade-bot/setups', queryParams: { a: '1' } });
    expect(f.componentInstance.paletteOpen()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/trade-bot/setups'], { queryParams: { a: '1' } });
  });

  it('thu gọn menu được nhớ lại', () => {
    localStorage.removeItem('app.side.collapsed');
    const f = setup();
    f.componentInstance.toggleCollapsed();
    expect(f.componentInstance.collapsed()).toBe(true);
    expect(localStorage.getItem('app.side.collapsed')).toBe('true');
    localStorage.removeItem('app.side.collapsed');
  });
});

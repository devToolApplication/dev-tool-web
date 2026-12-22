import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { KeycloakService } from '@core/auth/keycloak.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { NotificationStore } from '@core/notifications/notification.store';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it, vi } from 'vitest';
import { AppShellModule } from '../../app-shell.module';
import { HeaderComponent } from './header.component';

function setup(mobile: boolean) {
  TestBed.configureTestingModule({
    imports: [AppShellModule],
    providers: [
      ...provideSharedTesting(),
      { provide: NotificationStore, useValue: { unreadCount: () => 0, items: () => [], isLoading: () => false, error: () => null, hasMore: () => false, start: vi.fn() } },
      { provide: NOTIFICATION_SOCKET, useValue: { status: () => 'connected' } },
      {
        provide: KeycloakService,
        useValue: { userInfo: { name: 'An Nguyen', realm_access: { roles: ['JOB_ADMIN'] } }, logout: vi.fn() },
      },
    ],
  });
  const f = TestBed.createComponent(HeaderComponent);
  f.componentRef.setInput('mobile', mobile);
  f.detectChanges();
  return f;
}

describe('HeaderComponent', () => {
  it('desktop: có ô tìm Ctrl K, công tắc theme và avatar; bấm ô tìm phát searchClick', () => {
    const f = setup(false);
    let searches = 0;
    f.componentInstance.searchClick.subscribe(() => searches++);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('kbd').length).toBe(2);
    expect(el.querySelector('app-theme-switch')).not.toBeNull();
    expect(el.textContent).toContain('AN');
    (el.querySelector('.header__search') as HTMLElement).click();
    expect(searches).toBe(1);
  });

  it('mobile: có nút menu phát menuClick và nút tìm dạng icon', () => {
    const f = setup(true);
    let menus = 0;
    f.componentInstance.menuClick.subscribe(() => menus++);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.header__search')).toBeNull();
    (el.querySelector('.header__icon-btn') as HTMLElement).click();
    expect(menus).toBe(1);
    expect(el.querySelectorAll('.header__icon-btn').length).toBe(2);
  });

  it('menu tài khoản có mục Cài đặt (trước Đăng xuất) và mở màn /settings', () => {
    const f = setup(false);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const items = f.componentInstance.accountMenuItems;
    expect(items.map((i) => i.label)).toEqual(['layout.settings', 'layout.logout']);
    items[0].command?.({} as never);
    expect(nav).toHaveBeenCalledWith('/settings');
  });
});

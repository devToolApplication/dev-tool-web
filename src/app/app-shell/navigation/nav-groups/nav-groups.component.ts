import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { filter, map, startWith } from 'rxjs';
import type { AppModule, AppNavGroup, AppNavItem } from '../config/app-modules.config';
import { MenuBadgeService } from '../menu-badge.service';

export const NAV_COLLAPSED_KEY = 'app.nav.collapsed';

function readCollapsed(): string[] {
  try {
    const raw = localStorage.getItem(NAV_COLLAPSED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'app-nav-groups',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nav-groups.component.html',
  styleUrl: './nav-groups.component.css',
})
export class NavGroupsComponent {
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);
  private readonly badges = inject(MenuBadgeService);

  readonly module = input.required<AppModule>();
  readonly navigate = output<void>();

  private readonly collapsed = signal<readonly string[]>(readCollapsed());
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly groups = computed(() =>
    this.module()
      .groups.map((g) => ({ group: g, items: g.items.filter((i) => this.isVisible(i)) }))
      .filter((g) => g.items.length > 0),
  );

  isActive(item: AppNavItem): boolean {
    const path = this.url().split(/[?#]/)[0];
    return path === item.route || path.startsWith(`${item.route}/`);
  }

  groupHasActive(items: readonly AppNavItem[]): boolean {
    return items.some((i) => this.isActive(i));
  }

  isOpen(group: AppNavGroup, items: readonly AppNavItem[]): boolean {
    // Danh sách lưu các nhóm người dùng đã đổi khác mặc định.
    const toggled = this.collapsed().includes(group.id);
    return this.groupHasActive(items) || toggled === !!group.defaultClosed;
  }

  toggle(group: AppNavGroup, items: readonly AppNavItem[]): void {
    if (this.groupHasActive(items)) {
      return;
    }
    const next = this.collapsed().includes(group.id)
      ? this.collapsed().filter((id) => id !== group.id)
      : [...this.collapsed(), group.id];
    this.collapsed.set(next);
    try {
      localStorage.setItem(NAV_COLLAPSED_KEY, JSON.stringify(next));
    } catch {
      // localStorage bị chặn: chỉ giữ trong phiên.
    }
  }

  /** Tổng badge của nhóm đang gập, để không bỏ sót việc đang chờ. */
  hiddenBadge(items: readonly AppNavItem[]): { count: number; ai: boolean } | null {
    const counted = items.filter((i) => this.badge(i) !== null);
    if (!counted.length) {
      return null;
    }
    return {
      count: counted.reduce((sum, i) => sum + (this.badge(i) ?? 0), 0),
      ai: counted.every((i) => i.badgeTone === 'ai'),
    };
  }

  badge(item: AppNavItem): number | null {
    if (!item.badgeSource) {
      return null;
    }
    const value = this.badges.count(item.badgeSource)();
    return value !== null && value > 0 ? value : null;
  }

  private isVisible(item: AppNavItem): boolean {
    return item.enabled !== false && item.permissions.every((p) => this.permissions.has(p));
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  ViewChild,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SETTINGS_ROUTES } from '@features/settings/settings.constants';
import { KeycloakService } from '@core/auth/keycloak.service';
import type { AppMenuItem as MenuItemType } from '@shared/ui/primitives/button-split/button-split';
import { TieredMenuComponent } from '@shared/ui/primitives/tiered-menu/tiered-menu';
import { filter } from 'rxjs';
import { allNavItems } from '../config/app-modules.config';

interface AppShellUserInfo {
  family_name?: string;
  given_name?: string;
  name?: string;
  preferred_username?: string;
  realm_access?: { roles?: string[] };
  resource_access?: Record<string, { roles?: string[] }>;
}

@Component({
  selector: 'app-header',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly keycloakService = inject(KeycloakService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mobile = input(false);
  readonly menuOpen = input(false);

  readonly menuClick = output<void>();
  readonly searchClick = output<void>();

  @ViewChild('userMenu') userMenu!: TieredMenuComponent;

  readonly userMenuId = 'app-user-menu';
  readonly pageTitle = signal('layout.brandName');
  readonly userDisplayName = signal('layout.userUnknown');
  readonly userRoleLabel = signal('layout.roleFallback');
  readonly userInitials = signal('DT');

  readonly accountMenuItems: MenuItemType[] = [
    { label: 'layout.settings', icon: 'pi pi-cog', command: () => this.openSettings() },
    { label: 'layout.logout', icon: 'pi pi-sign-out', command: () => this.logout() },
  ];

  ngOnInit(): void {
    this.updateUserSummary();
    this.updatePageTitle();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updatePageTitle());
  }

  toggleAccountMenu(event: Event): void {
    this.userMenu.toggle(event);
  }

  private openSettings(): void {
    this.userMenu.hide();
    void this.router.navigateByUrl(SETTINGS_ROUTES.root);
  }

  private logout(): void {
    this.userMenu.hide();
    void this.keycloakService.logout();
  }

  private updatePageTitle(): void {
    const route = this.resolveRouteTitle();
    if (route) {
      this.pageTitle.set(route);
      return;
    }
    const path = this.router.url.split(/[?#]/)[0];
    const match = allNavItems()
      .filter((i) => path === i.route || path.startsWith(`${i.route}/`))
      .sort((a, b) => b.route.length - a.route.length)[0];
    this.pageTitle.set(match?.label ?? 'layout.brandName');
  }

  private resolveRouteTitle(): string | undefined {
    let current = this.router.routerState.snapshot.root;
    while (current.firstChild) {
      current = current.firstChild;
    }
    const title = current.data?.['title'];
    return typeof title === 'string' && title.trim() ? title : undefined;
  }

  private updateUserSummary(): void {
    const info = this.keycloakService.userInfo as AppShellUserInfo | undefined;
    const fullName = [info?.given_name, info?.family_name].filter(Boolean).join(' ').trim();
    const name =
      info?.name?.trim() || fullName || info?.preferred_username?.trim() || 'layout.userUnknown';
    const roles = [
      ...(info?.realm_access?.roles ?? []),
      ...Object.values(info?.resource_access ?? {}).flatMap((a) => a.roles ?? []),
    ];
    this.userDisplayName.set(name);
    this.userRoleLabel.set(
      roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN') ? 'layout.roleAdmin' : 'layout.roleFallback',
    );
    this.userInitials.set(this.initials(name));
  }

  private initials(name: string): string {
    if (name.startsWith('layout.')) {
      return 'DT';
    }
    const tokens = name.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) {
      return 'DT';
    }
    const text = tokens.length === 1 ? tokens[0].slice(0, 2) : `${tokens[0][0]}${tokens[tokens.length - 1][0]}`;
    return text.toUpperCase();
  }
}

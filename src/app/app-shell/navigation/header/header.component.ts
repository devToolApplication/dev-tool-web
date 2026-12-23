import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SETTINGS_ROUTES } from '@features/settings/settings.constants';
import { KeycloakService } from '@core/auth/keycloak.service';
import { filter, fromEvent } from 'rxjs';
import { allNavItems } from '../config/app-modules.config';

interface AppShellUserInfo {
  family_name?: string;
  given_name?: string;
  name?: string;
  preferred_username?: string;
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly mobile = input(false);
  readonly menuOpen = input(false);
  /** key i18n của module đang đứng, null khi ở ngoài module. */
  readonly moduleLabel = input<string | null>(null);

  readonly menuClick = output<void>();
  readonly searchClick = output<void>();

  readonly pageTitle = signal('layout.brandName');
  readonly userDisplayName = signal('layout.userUnknown');
  readonly userInitials = signal('DT');

  constructor() {
    fromEvent(document, 'click')
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        const menu = this.host.nativeElement.querySelector('details');
        if (menu && !menu.contains(event.target as Node)) menu.removeAttribute('open');
      });
  }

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

  protected openSettings(): void {
    this.closeAccountMenu();
    void this.router.navigateByUrl(SETTINGS_ROUTES.root);
  }

  protected logout(): void {
    this.closeAccountMenu();
    void this.keycloakService.logout();
  }

  private closeAccountMenu(): void {
    this.host.nativeElement.querySelector('details')?.removeAttribute('open');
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
    this.userDisplayName.set(name);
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

import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { APP_MODULES } from '../../navigation/config/app-modules.config';
import type { AppModule } from '../../navigation/config/app-modules.config';

const QUERIES = ['(min-width: 768px)', '(min-width: 1280px)'] as const;

@Component({
  selector: 'app-base-layout',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './base.layout.html',
  styleUrl: './base.layout.css',
})
export class BaseLayoutComponent {
  private readonly router = inject(Router);
  private readonly breakpoints = inject(BreakpointObserver);

  readonly modules = APP_MODULES;
  readonly mobileNavOpen = signal(false);

  /** 0 = mobile (<768), 1 = tablet (768–1279), 2 = desktop (≥1280). */
  readonly level = toSignal(
    this.breakpoints.observe([...QUERIES]).pipe(
      map((s) => (s.breakpoints[QUERIES[1]] ? 2 : s.breakpoints[QUERIES[0]] ? 1 : 0)),
    ),
    { initialValue: 2 },
  );
  readonly isMobile = computed(() => this.level() === 0);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly activeModule = computed<AppModule | null>(() => {
    const path = this.url().split(/[?#]/)[0];
    return (
      this.modules.find((m) => path === m.rootRoute || path.startsWith(`${m.rootRoute}/`)) ??
      this.modules[0] ??
      null
    );
  });

  openMobileNav(): void {
    this.mobileNavOpen.set(true);
  }
}

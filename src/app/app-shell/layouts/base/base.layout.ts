import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import type { CommandItem } from '@shared/ui/patterns/command-palette/command-palette.models';
import { Subject, filter, map, startWith } from 'rxjs';
import { CommandSearchService } from '../../navigation/command-search.service';
import { APP_MODULES } from '../../navigation/config/app-modules.config';
import type { AppModule } from '../../navigation/config/app-modules.config';

const QUERIES = ['(min-width: 768px)', '(min-width: 1280px)'] as const;
export const SIDE_COLLAPSED_KEY = 'app.side.collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDE_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-base-layout',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onDocumentKeydown($event)' },
  templateUrl: './base.layout.html',
  styleUrl: './base.layout.css',
})
export class BaseLayoutComponent {
  private readonly router = inject(Router);
  private readonly breakpoints = inject(BreakpointObserver);

  private readonly search = inject(CommandSearchService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly query$ = new Subject<string>();

  readonly modules = APP_MODULES;
  readonly paletteOpen = signal(false);
  readonly paletteItems = signal<readonly CommandItem[]>([]);
  readonly paletteLoading = signal(false);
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

  /** null khi đứng ngoài mọi module (ví dụ /settings). */
  readonly routeModule = computed<AppModule | null>(() => {
    const path = this.url().split(/[?#]/)[0];
    return (
      this.modules.find((m) => path === m.rootRoute || path.startsWith(`${m.rootRoute}/`)) ?? null
    );
  });

  private readonly userCollapsed = signal(readCollapsed());
  /** Màn 768–1279px luôn thu gọn để chừa chỗ cho nội dung. */
  readonly collapsed = computed(() => this.level() === 1 || this.userCollapsed());

  toggleCollapsed(): void {
    this.userCollapsed.update((value) => !value);
    try {
      localStorage.setItem(SIDE_COLLAPSED_KEY, String(this.userCollapsed()));
    } catch {
      // localStorage bị chặn: chỉ giữ trong phiên.
    }
  }

  constructor() {
    this.search
      .search(this.query$)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => {
        this.paletteItems.set(items);
        this.paletteLoading.set(false);
      });
  }

  openPalette(): void {
    this.paletteOpen.set(true);
    this.paletteLoading.set(true);
    this.query$.next('');
  }

  closePalette(): void {
    this.paletteOpen.set(false);
  }

  onQuery(text: string): void {
    this.paletteLoading.set(true);
    this.query$.next(text);
  }

  onPick(item: CommandItem): void {
    this.closePalette();
    void this.router.navigate([item.route], { queryParams: item.queryParams });
  }

  onDocumentKeydown(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') {
      return;
    }
    const target = event.target;
    if (
      !this.paletteOpen() &&
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
    if (this.paletteOpen()) {
      this.closePalette();
    } else {
      this.openPalette();
    }
  }
}

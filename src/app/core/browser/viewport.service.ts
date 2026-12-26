import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ViewportService {
  readonly isTabletUp: Signal<boolean>;
  readonly isDesktop: Signal<boolean>;

  constructor() {
    const document = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);
    const tabletState = signal(false);
    const desktopState = signal(false);
    const view = document.defaultView;

    this.isTabletUp = tabletState.asReadonly();
    this.isDesktop = desktopState.asReadonly();
    if (!view || typeof view.matchMedia !== 'function') return;

    const tabletQuery = view.matchMedia('(min-width: 768px)');
    const desktopQuery = view.matchMedia('(min-width: 1280px)');
    const updateTablet = (event: MediaQueryListEvent): void => tabletState.set(event.matches);
    const updateDesktop = (event: MediaQueryListEvent): void => desktopState.set(event.matches);
    tabletState.set(tabletQuery.matches);
    desktopState.set(desktopQuery.matches);
    tabletQuery.addEventListener('change', updateTablet);
    desktopQuery.addEventListener('change', updateDesktop);
    destroyRef.onDestroy(() => {
      tabletQuery.removeEventListener('change', updateTablet);
      desktopQuery.removeEventListener('change', updateDesktop);
    });
  }
}

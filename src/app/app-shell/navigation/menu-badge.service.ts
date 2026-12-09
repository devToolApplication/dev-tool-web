import { Injectable, Signal, computed, signal } from '@angular/core';

/** Đăng ký nguồn số đếm (badge menu) theo tên; menu đọc qua `count(source)`. */
@Injectable({ providedIn: 'root' })
export class MenuBadgeService {
  private readonly sources = signal<ReadonlyMap<string, Signal<number | null>>>(new Map());

  register(source: string, count: Signal<number | null>): void {
    this.sources.update((current) => new Map(current).set(source, count));
  }

  count(source: string): Signal<number | null> {
    return computed(() => this.sources().get(source)?.() ?? null);
  }
}

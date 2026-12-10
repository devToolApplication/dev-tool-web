import { BreakpointObserver } from '@angular/cdk/layout';
import type { Provider, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TradeBotModule } from '../trade-bot.module';

/** jsdom không có matchMedia; ThemeService và biểu đồ cần nó. */
function ensureMatchMedia(): void {
  if (typeof window.matchMedia === 'function') return;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }),
  });
}

/** Dựng một component của module Trade Bot với input cho trước (dùng trong spec). */
export function render<T>(cmp: Type<T>, inputs: Record<string, unknown> = {}, providers: Provider[] = []): { f: ComponentFixture<T>; c: T; el: HTMLElement } {
  ensureMatchMedia();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [TradeBotModule], providers: [provideRouter([]), { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false, breakpoints: {} }), isMatched: () => false } }, ...providers] });
  const f = TestBed.createComponent(cmp);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
}

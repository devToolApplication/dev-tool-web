import type { Provider, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TradeBotModule } from '../trade-bot.module';

/** Dựng một component của module Trade Bot với input cho trước (dùng trong spec). */
export function render<T>(cmp: Type<T>, inputs: Record<string, unknown> = {}, providers: Provider[] = []): { f: ComponentFixture<T>; c: T; el: HTMLElement } {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [TradeBotModule], providers: [provideRouter([]), ...providers] });
  const f = TestBed.createComponent(cmp);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
}

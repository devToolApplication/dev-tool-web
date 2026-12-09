import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { SplitLayoutComponent } from './split-layout.component';

describe('SplitLayoutComponent', () => {
  function setup(matches: boolean) {
    const state$ = new BehaviorSubject({ matches, breakpoints: {} });
    TestBed.configureTestingModule({
      declarations: [SplitLayoutComponent],
      providers: [{ provide: BreakpointObserver, useValue: { observe: () => state$ } }],
    });
    const f = TestBed.createComponent(SplitLayoutComponent);
    const emitted: boolean[] = [];
    f.componentInstance.wideChange.subscribe((v) => emitted.push(v));
    f.detectChanges();
    return { f, state$, emitted };
  }

  it('≥ xl → hai cột và wideChange(true)', () => {
    const { f, emitted } = setup(true);
    expect(f.nativeElement.querySelector('.split--wide')).not.toBeNull();
    expect(emitted).toEqual([true]);
  });

  it('< xl → xếp chồng, không phát sự kiện thừa', () => {
    const { f, state$, emitted } = setup(false);
    expect(f.nativeElement.querySelector('.split--wide')).toBeNull();
    state$.next({ matches: true, breakpoints: {} });
    f.detectChanges();
    state$.next({ matches: false, breakpoints: {} });
    f.detectChanges();
    expect(emitted).toEqual([true, false]);
  });
});

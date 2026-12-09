import { DestroyRef, Directive, ElementRef, afterNextRender, inject, output } from '@angular/core';

/** Phát `visibleChange` khi phần tử mốc vào/ra khung nhìn. Không có IntersectionObserver thì luôn coi là hiện. */
@Directive({ selector: '[tbStickySentinel]', standalone: true })
export class StickySentinelDirective {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly visibleChange = output<boolean>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const io = new IntersectionObserver((entries) => {
        const last = entries[entries.length - 1];
        if (last) this.visibleChange.emit(last.isIntersecting);
      });
      io.observe(this.el.nativeElement);
      destroyRef.onDestroy(() => io.disconnect());
    });
  }
}

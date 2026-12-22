import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Progress } from '../../models/novel-view';

/** Thanh tiến độ: xong, cần xem, đang dịch. */
@Component({
  selector: 'nt-progress',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="done" [style.width.%]="share().done"></span>
    <span class="review" [style.width.%]="share().review"></span>
    <span class="running" [style.width.%]="share().running"></span>
  `,
  styles: `
    :host {
      display: flex;
      height: 0.375rem;
      border-radius: 999px;
      overflow: hidden;
      background: var(--app-surface-soft);
    }
    .done {
      background: var(--app-ok);
    }
    .review {
      background: var(--app-warn-text);
    }
    .running {
      background: var(--app-primary);
    }
  `,
  host: { 'aria-hidden': 'true' },
})
export class ProgressComponent {
  readonly value = input.required<Progress>();
  protected readonly share = computed(() => {
    const v = this.value();
    const of = (n: number) => (v.total ? (n / v.total) * 100 : 0);
    return { done: of(v.done), review: of(v.review), running: of(v.running) };
  });
}

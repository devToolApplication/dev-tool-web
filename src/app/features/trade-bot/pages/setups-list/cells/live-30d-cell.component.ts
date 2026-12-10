import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SetupRow } from '../../../models/setup/setup.model';

/** Ô 30 ngày live: số tín hiệu và tổng R (xanh khi lãi, đỏ khi lỗ, có dấu). */
@Component({
  selector: 'tb-live-30d-cell',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .num { white-space: nowrap; }
    .muted { color: var(--app-text-muted); }
    .pos { color: var(--app-ok); }
    .neg { color: var(--app-bad); }
  `,
  template: `
    @if (row().live30d; as l) {
      <span class="num">{{ l.signals }} · <span [class.pos]="l.totalR > 0" [class.neg]="l.totalR < 0">{{ l.totalR | tbFormatR }}</span></span>
    } @else {
      <span class="muted">—</span>
    }
  `,
})
export class Live30dCellComponent {
  readonly row = input.required<SetupRow>();
}

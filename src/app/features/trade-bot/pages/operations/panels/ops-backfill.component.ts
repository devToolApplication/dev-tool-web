import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { OpsBackfillItem } from '../../../models/ops/ops.model';

@Component({
  selector: 'tb-ops-backfill',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 12px; }
    .sym { font-family: ui-monospace, monospace; font-size: 0.8125rem; }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.backfill.title" [error]="error()" [empty]="!!items() && items()!.length === 0" emptyTitle="tradeBot.operations.backfill.empty" (retry)="retry.emit()">
      <ul>
        @for (b of items() ?? []; track b.symbol) {
          <li>
            <span class="sym">{{ b.symbol }}</span>
            <app-progress-meter [value]="b.monthsTotal ? (b.monthsDone / b.monthsTotal) * 100 : 0" [label]="b.monthsDone + ' / ' + b.monthsTotal" tone="default"></app-progress-meter>
          </li>
        }
      </ul>
    </app-section-panel>
  `,
})
export class OpsBackfillComponent {
  readonly items = input<readonly OpsBackfillItem[] | null>(null);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
}

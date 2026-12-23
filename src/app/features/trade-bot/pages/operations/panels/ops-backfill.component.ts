import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { OpsBackfillItem } from '../../../models/ops/ops.model';

@Component({
  selector: 'tb-ops-backfill',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: grid; min-width: 0; }
    .grid { display: grid; gap: 8px; justify-items: start; }
    p { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); overflow-wrap: anywhere; }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.backfill.title" [error]="error()" [empty]="!!items() && items()!.length === 0" emptyTitle="tradeBot.operations.backfill.empty" (retry)="retry.emit()">
      <div class="grid">
        <app-chip [label]="(items() ?? []).length + ' coin'" variant="muted"></app-chip>
        <p>
          @for (b of items() ?? []; track b.symbol; let last = $last) {
            {{ b.symbol }} {{ b.monthsDone }}/{{ b.monthsTotal }}{{ last ? '' : ' · ' }}
          }
        </p>
      </div>
    </app-section-panel>
  `,
})
export class OpsBackfillComponent {
  readonly items = input<readonly OpsBackfillItem[] | null>(null);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
}

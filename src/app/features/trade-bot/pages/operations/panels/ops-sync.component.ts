import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { OpsSync } from '../../../models/ops/ops.model';
import { clockText } from '../operations.vm';

@Component({
  selector: 'tb-ops-sync',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: grid; min-width: 0; }
    .grid { display: grid; gap: 8px; justify-items: start; }
    p { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); overflow-wrap: anywhere; }
    .bad { color: var(--app-bad-text); }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.sync.title" [error]="error()" (retry)="retry.emit()">
      @if (data(); as d) {
        <div class="grid">
          <app-chip [label]="(d.failing.length ? 'tradeBot.operations.sync.stateError' : 'tradeBot.operations.sync.stateOk') | translateContent" [variant]="d.failing.length ? 'danger' : 'success'"></app-chip>
          <p>{{ 'tradeBot.operations.sync.last' | translateContent }} {{ last() }} · weight {{ d.weightUsed }}/{{ d.weightLimit }}</p>
          @if (d.rateLimit429 || d.rateLimit418) {
            <p>{{ 'tradeBot.operations.sync.rateLimit' | translateContent }}: 429 × {{ d.rateLimit429 }} · 418 × {{ d.rateLimit418 }}</p>
          }
          @for (f of d.failing; track f.symbol) {
            <p class="bad"><strong>{{ f.symbol }}</strong>@if (f.error) { — {{ f.error }} }</p>
          }
        </div>
      }
    </app-section-panel>
  `,
})
export class OpsSyncComponent {
  readonly data = input<OpsSync | null>(null);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly last = computed(() => clockText(this.data()?.lastSyncAt ?? null));
}

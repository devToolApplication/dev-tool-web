import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { OpsPoint, OpsSync } from '../../../models/ops/ops.model';
import { clockText, toLineSeries, weightPct, weightTone } from '../operations.vm';

@Component({
  selector: 'tb-ops-sync',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; gap: 12px; }
    dl { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; }
    .wide { grid-column: 1 / -1; }
    dt { font-size: 0.75rem; color: var(--app-text-muted); }
    dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    .h { margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--app-text-muted); }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
    li { padding: 8px 12px; border-radius: 8px; background: var(--app-bad-bg); color: var(--app-bad); font-size: 0.8125rem; overflow-wrap: anywhere; }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.sync.title" [error]="error()" (retry)="retry.emit()">
      @if (data(); as d) {
        <div class="grid">
          <dl>
            <div><dt>{{ 'tradeBot.operations.sync.last' | translateContent }}</dt><dd>{{ last() }}</dd></div>
            <div class="wide"><dt>{{ 'tradeBot.operations.sync.rateLimit' | translateContent }}</dt><dd>429: {{ d.rateLimit429 }} · 418: {{ d.rateLimit418 }}</dd></div>
          </dl>
          <app-progress-meter [value]="pct()" [label]="'tradeBot.operations.sync.weight' | translateContent" [tone]="tone()"></app-progress-meter>
          <span class="h">{{ d.weightUsed }} / {{ d.weightLimit }}</span>
          <app-line-chart [series]="series()" [compact]="true" [height]="96" ariaLabel="tradeBot.operations.sync.chartLabel"></app-line-chart>
          <p class="h">{{ 'tradeBot.operations.sync.failing' | translateContent }}</p>
          @if (d.failing.length) {
            <ul>@for (f of d.failing; track f.symbol) { <li><strong>{{ f.symbol }}</strong> — {{ f.error }}</li> }</ul>
          } @else {
            <span class="h">{{ 'tradeBot.operations.none' | translateContent }}</span>
          }
        </div>
      }
    </app-section-panel>
  `,
})
export class OpsSyncComponent {
  readonly data = input<OpsSync | null>(null);
  readonly points = input<readonly OpsPoint[]>([]);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly pct = computed(() => weightPct(this.data()?.weightUsed ?? 0, this.data()?.weightLimit ?? 0));
  protected readonly tone = computed(() => weightTone(this.pct()));
  protected readonly last = computed(() => clockText(this.data()?.lastSyncAt ?? null));
  protected readonly series = computed(() => toLineSeries('weight', 'weight', 'ai', this.points()));
}

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { OpsPoint, OpsWebsocket } from '../../../models/ops/ops.model';
import { toLineSeries, wsVariant } from '../operations.vm';

@Component({
  selector: 'tb-ops-websocket',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; gap: 12px; }
    dl { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 16px; }
    dt { font-size: 0.75rem; color: var(--app-text-muted); }
    dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    .h { margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--app-text-muted); }
    ul { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.ws.title" [error]="error()" (retry)="retry.emit()">
      @if (data(); as d) {
        <div class="grid">
          <app-chip [label]="'tradeBot.operations.ws.state.' + d.state | translateContent" [variant]="variant()"></app-chip>
          <dl>
            <div><dt>{{ 'tradeBot.operations.ws.connections' | translateContent }}</dt><dd>{{ d.connections }} · {{ d.streams }}</dd></div>
            <div><dt>{{ 'tradeBot.operations.ws.reconnects' | translateContent }}</dt><dd>{{ d.reconnects24h }}</dd></div>
            <div><dt>{{ 'tradeBot.operations.ws.p95' | translateContent }}</dt><dd>{{ d.latencyP95Ms }} ms</dd></div>
          </dl>
          <app-line-chart [series]="series()" [compact]="true" [height]="96" ariaLabel="tradeBot.operations.ws.chartLabel"></app-line-chart>
          <p class="h">{{ 'tradeBot.operations.ws.stale' | translateContent }}</p>
          @if (d.staleSymbols.length) {
            <ul>@for (s of d.staleSymbols; track s) { <li><app-chip [label]="s" variant="warning"></app-chip></li> }</ul>
          } @else {
            <span class="h">{{ 'tradeBot.operations.none' | translateContent }}</span>
          }
        </div>
      }
    </app-section-panel>
  `,
})
export class OpsWebsocketComponent {
  readonly data = input<OpsWebsocket | null>(null);
  readonly points = input<readonly OpsPoint[]>([]);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly variant = computed(() => wsVariant(this.data()?.state ?? 'DOWN'));
  protected readonly series = computed(() => toLineSeries('ws', 'p95', 'primary', this.points()));
}

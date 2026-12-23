import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { OpsWebsocket } from '../../../models/ops/ops.model';
import { wsVariant } from '../operations.vm';

@Component({
  selector: 'tb-ops-websocket',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: grid; min-width: 0; }
    .grid { display: grid; gap: 8px; justify-items: start; }
    p { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); overflow-wrap: anywhere; }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.ws.title" [error]="error()" (retry)="retry.emit()">
      @if (data(); as d) {
        <div class="grid">
          <app-chip [label]="'tradeBot.operations.ws.state.' + d.state | translateContent" [variant]="variant()"></app-chip>
          <p>{{ d.connections }} {{ 'tradeBot.operations.ws.connectionsShort' | translateContent }} · {{ d.streams }} stream · {{ 'tradeBot.operations.ws.reconnectsShort' | translateContent }} {{ d.reconnects24h }} · p95 {{ d.latencyP95Ms }} ms</p>
          @if (d.staleSymbols.length) {
            <p>{{ 'tradeBot.operations.ws.stale' | translateContent }}: {{ d.staleSymbols.join(', ') }}</p>
          }
        </div>
      }
    </app-section-panel>
  `,
})
export class OpsWebsocketComponent {
  readonly data = input<OpsWebsocket | null>(null);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly variant = computed(() => wsVariant(this.data()?.state ?? 'DOWN'));
}

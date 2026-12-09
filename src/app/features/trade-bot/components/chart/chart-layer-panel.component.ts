import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { LayerId, PaneId } from '../../models/chart/chart.model';

interface Row<T> {
  readonly id: T;
  readonly label: string;
}

/** Bảng bật/tắt lớp trên chart. Thuần hiển thị: không inject store; phát sự kiện cho trang. */
@Component({
  selector: 'tb-chart-layer-panel',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .grp { display: grid; gap: 12px; }
    h3 { margin: 0; font-size: 0.8125rem; font-weight: 650; color: var(--app-text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .note { margin: 0; font-size: 0.75rem; line-height: 1.5; color: var(--app-text-muted); }
  `,
  template: `
    <div class="grp">
      <h3>{{ 'tradeBot.chart.layers.title' | translateContent }}</h3>
      @for (l of layerRows; track l.id) {
        <app-toggle-switch [label]="l.label" [value]="layers().has(l.id)" [disabled]="l.id === 'trades' && !hasRun()" (valueChange)="toggleLayer.emit(l.id)"></app-toggle-switch>
      }
      <h3>{{ 'tradeBot.chart.panes.title' | translateContent }}</h3>
      @for (p of paneRows; track p.id) {
        <app-toggle-switch [label]="p.label" [value]="panes().has(p.id)" (valueChange)="togglePane.emit(p.id)"></app-toggle-switch>
      }
      <p class="note">{{ 'tradeBot.chart.noteIndicators' | translateContent }}</p>
      <p class="note">{{ 'tradeBot.chart.noteLimit' | translateContent }}</p>
    </div>
  `,
})
export class ChartLayerPanelComponent {
  readonly layers = input.required<ReadonlySet<LayerId>>();
  readonly panes = input.required<ReadonlySet<PaneId>>();
  readonly hasRun = input(false);
  readonly toggleLayer = output<LayerId>();
  readonly togglePane = output<PaneId>();

  protected readonly layerRows: readonly Row<LayerId>[] = [
    { id: 'trades', label: 'tradeBot.chart.layers.trades' },
    { id: 'signals', label: 'tradeBot.chart.layers.signals' },
    { id: 'zones', label: 'tradeBot.chart.layers.zones' },
    { id: 'ma', label: 'tradeBot.chart.layers.ma' },
    { id: 'windows', label: 'tradeBot.chart.layers.windows' },
    { id: 'live', label: 'tradeBot.chart.layers.live' },
  ];
  protected readonly paneRows: readonly Row<PaneId>[] = [
    { id: 'rsi', label: 'RSI' },
    { id: 'volume', label: 'Volume' },
  ];
}

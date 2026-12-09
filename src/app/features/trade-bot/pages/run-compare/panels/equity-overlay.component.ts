import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { LineSeriesInput } from '@shared/ui/patterns/line-chart/line-chart.models';

/** Đường vốn hai run chồng lên nhau (A nét liền, B nét đứt). */
@Component({
  selector: 'tb-compare-equity-overlay',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 8px; }
    h3 { margin: 0; font-size: 1rem; }
    .empty { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.compare.equity' | translateContent }}</h3>
      @if (series().length) {
        <app-line-chart [series]="series()" [height]="240" ariaLabel="tradeBot.compare.equity"></app-line-chart>
      } @else {
        <p class="empty">{{ 'tradeBot.compare.equityEmpty' | translateContent }}</p>
      }
    </section>
  `,
})
export class CompareEquityOverlayComponent {
  readonly series = input.required<readonly LineSeriesInput[]>();
}

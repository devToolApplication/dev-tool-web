import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { TradeChartModel } from '../../pages/run-report/tabs/trades/trades-tab.vm';

/** Chart nến của một lệnh: vào/ra, SL/TP và vùng tín hiệu. Chỉ vẽ, không tự tải dữ liệu. */
@Component({
  selector: 'tb-trade-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; position: relative; min-width: 0; max-width: 100%; overflow: hidden; }
    app-price-chart { display: block; width: 100%; min-width: 0; max-width: 100%; overflow: hidden; }
    .busy { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--app-surface, #fff) 70%, transparent); font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    @if (error()) {
      <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
    } @else {
      <app-price-chart
        [bars]="model().bars"
        [markers]="model().markers"
        [lines]="model().lines"
        [bands]="model().bands"
        [height]="height()"
        ariaLabel="tradeBot.trades.chartLabel"
      ></app-price-chart>
      @if (loading()) {
        <div class="busy" role="status">{{ 'tradeBot.trades.chartLoading' | translateContent }}</div>
      } @else if (model().bars.length === 0) {
        <div class="busy">{{ 'tradeBot.trades.chartEmpty' | translateContent }}</div>
      }
    }
  `,
})
export class TradeChartComponent {
  readonly model = input.required<TradeChartModel>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly height = input(320);
  readonly retry = output<void>();
}

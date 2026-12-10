import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { extractErrorMessage } from '@core/http/error-message';
import type { Subscription } from 'rxjs';
import { TradeChartsApiService } from '../../../api/trade-charts-api.service';
import type { Signal } from '../../../models/signal/signal.model';
import type { TradeChartModel } from '../../run-report/tabs/trades/trades-tab.vm';
import { toSignalChartModel } from '../signals.vm';

const DAY = 86_400_000;
const EMPTY: TradeChartModel = { bars: [], markers: [], lines: [], bands: [] };

/** Chart nến quanh một tín hiệu (3 ngày trước, 1 ngày sau) với đường vào/SL/TP. */
@Component({
  selector: 'tb-signal-chart-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .body { display: grid; gap: 12px; min-width: 0; }
    .meta { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); font-family: ui-monospace, monospace; }
  `,
  template: `
    <app-drawer [open]="open()" [title]="title()" size="wide" (openChange)="!$event && closed.emit()">
      @if (signal(); as s) {
        <div class="body">
          <p class="meta">{{ s.setupCode }}@v{{ s.version }} · {{ s.status }}</p>
          <tb-trade-chart [model]="model()" [loading]="loading()" [error]="error()" [height]="360" (retry)="load()"></tb-trade-chart>
        </div>
      }
    </app-drawer>
  `,
})
export class SignalChartDrawerComponent {
  private readonly api = inject(TradeChartsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private sub: Subscription | null = null;

  readonly open = input(false);
  readonly signal = input<Signal | null>(null);
  readonly closed = output<void>();
  protected readonly model = signal<TradeChartModel>(EMPTY);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected title(): string {
    const s = this.signal();
    return s ? `${s.instrumentId} · ${s.side}` : '';
  }

  constructor() {
    effect(() => {
      if (this.open() && this.signal()) this.load();
    });
    this.destroyRef.onDestroy(() => this.sub?.unsubscribe());
  }

  protected load(): void {
    const s = this.signal();
    if (!s) return;
    this.sub?.unsubscribe();
    const t = Date.parse(s.time);
    this.loading.set(true);
    this.error.set(null);
    this.sub = this.api.getCandles({ instrumentId: s.instrumentId, tf: 'H1', from: t - 3 * DAY, to: t + DAY }).subscribe({
      next: (c) => {
        this.model.set(toSignalChartModel(c, s));
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.trades.chartFailed');
        this.loading.set(false);
      },
    });
  }
}

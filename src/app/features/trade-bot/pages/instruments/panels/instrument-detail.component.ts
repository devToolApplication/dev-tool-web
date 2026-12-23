import { ChangeDetectionStrategy, Component, effect, inject, input, output, untracked } from '@angular/core';
import { ChartStore } from '../../../stores/chart.store';
import type { Instrument } from '../../../models/instrument/instrument.model';

/** Chi tiết coin: nến realtime, cờ dữ liệu chậm, lỗi gần nhất, các ngày thiếu đã xác nhận. */
@Component({
  selector: 'tb-instrument-detail',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ChartStore],
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 12px; min-width: 0; }
    .head { display: flex; justify-content: space-between; gap: 8px; align-items: center; flex-wrap: wrap; }
    h3 { margin: 0; font-family: ui-monospace, monospace; font-size: 1.0625rem; }
    .flags { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .chart { position: relative; min-width: 0; overflow: hidden; }
    .busy { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--app-surface) 70%, transparent); font-size: 0.8125rem; color: var(--app-text-muted); }
    .h { margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--app-text-muted); text-transform: uppercase; letter-spacing: 0.02em; }
    .err { margin: 0; padding: 8px 12px; border-radius: 8px; background: var(--app-bad-bg); color: var(--app-bad); font-size: 0.8125rem; overflow-wrap: anywhere; }
    ul { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
    .none { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card">
      <div class="head">
        <h3>{{ instrument().symbol }}</h3>
        <span class="flags">
          @if (instrument().stale) {
            <app-chip [label]="'tradeBot.instruments.staleFlag' | translateContent" variant="warning"></app-chip>
          }
          <tb-live-candle-flag [on]="store.liveOn()" [stale]="store.isLiveStale()"></tb-live-candle-flag>
          <app-button size="sm" variant="secondary" label="tradeBot.instruments.close" (buttonClick)="closed.emit()"></app-button>
        </span>
      </div>
      <p class="none">{{ instrument().exchange }} · {{ 'tradeBot.instruments.col.fee' | translateContent }} {{ instrument().feePct }}% · {{ 'tradeBot.instruments.col.slippage' | translateContent }} {{ instrument().slippagePct }}%</p>
      @if (canResync() || canAdmin()) {
        <div class="flags">
          @if (canResync()) {
            <app-button size="sm" variant="secondary" label="tradeBot.instruments.resyncAction" (buttonClick)="resync.emit()"></app-button>
          }
          @if (canAdmin()) {
            <app-button size="sm" variant="secondary" label="tradeBot.instruments.editFees" (buttonClick)="fees.emit()"></app-button>
          }
        </div>
      }
      <div class="chart">
        @if (store.error()) {
          <app-error-state [message]="store.error()!" retryLabel="retry" (retry)="store.loadInitial()"></app-error-state>
        } @else {
          <app-price-chart [bars]="store.bars()" [height]="320" ariaLabel="tradeBot.chart.label"></app-price-chart>
          @if (store.isLoading()) {
            <div class="busy" role="status">{{ 'tradeBot.chart.loading' | translateContent }}</div>
          }
        }
      </div>
      <h4 class="h">{{ 'tradeBot.instruments.lastError' | translateContent }}</h4>
      @if (instrument().lastError; as e) {
        <p class="err" role="alert">{{ e }}</p>
      } @else {
        <p class="none">{{ 'tradeBot.instruments.noError' | translateContent }}</p>
      }
      <h4 class="h">{{ 'tradeBot.instruments.gaps' | translateContent }}</h4>
      @if (instrument().gapsConfirmed.length) {
        <ul>
          @for (g of instrument().gapsConfirmed; track g) {
            <li><app-chip [label]="g" variant="muted"></app-chip></li>
          }
        </ul>
      } @else {
        <p class="none">{{ 'tradeBot.instruments.noGaps' | translateContent }}</p>
      }
    </section>
  `,
})
export class InstrumentDetailComponent {
  protected readonly store = inject(ChartStore);
  readonly instrument = input.required<Instrument>();
  readonly canResync = input(false);
  readonly canAdmin = input(false);
  readonly resync = output<void>();
  readonly fees = output<void>();
  readonly closed = output<void>();

  constructor() {
    effect(() => {
      // BE yêu cầu id đầy đủ <SOURCE>:<SYMBOL>, không phải mã ngắn.
      const id = this.instrument().id;
      untracked(() => {
        this.store.stopLive();
        this.store.setInstrument(id, 'H1');
        this.store.loadInitial();
        this.store.watchLive();
      });
    });
  }
}

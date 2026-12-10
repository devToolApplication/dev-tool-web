import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Signal } from '../../../models/signal/signal.model';
import { planText, priceBar } from '../signals.vm';

/** Tín hiệu đang mở: thẻ cuộn ngang, mỗi thẻ có thanh giá SL · vào · TP và giá hiện tại. */
@Component({
  selector: 'tb-open-signals',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 1rem; }
    .row { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 4px; scroll-snap-type: x proximity; }
    .item { flex: 0 0 240px; scroll-snap-align: start; text-align: start; padding: 12px; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); display: grid; gap: 8px; cursor: pointer; font: inherit; color: inherit; }
    .item:hover, .item:focus-visible { border-color: var(--app-link); }
    .top { display: flex; justify-content: space-between; gap: 8px; font-size: 0.8125rem; }
    .coin { font-family: ui-monospace, monospace; font-weight: 600; }
    .side { font-size: 0.75rem; font-weight: 600; }
    .side--BUY { color: var(--app-ok); }
    .side--SELL { color: var(--app-bad); }
    .plan { font-family: ui-monospace, monospace; font-size: 0.75rem; color: var(--app-text-muted); }
    .bar { position: relative; height: 6px; border-radius: 3px; background: var(--app-border); margin: 6px 0; }
    .dot { position: absolute; top: -3px; width: 12px; height: 12px; border-radius: 50%; transform: translateX(-50%); border: 2px solid var(--app-surface); }
    .dot--sl { background: var(--app-bad); }
    .dot--tp { background: var(--app-ok); }
    .dot--entry { background: var(--app-text-muted); }
    .dot--price { background: var(--app-link); width: 14px; height: 14px; top: -4px; }
    .status { font-size: 0.75rem; color: var(--app-text-muted); }
    .empty { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card" [attr.aria-label]="'tradeBot.signals.openAria' | translateContent">
      <h3>{{ 'tradeBot.signals.openLabel' | translateContent }} {{ items().length }} · {{ 'tradeBot.signals.pendingLabel' | translateContent }} {{ pending() }}</h3>
      @if (items().length === 0) {
        <p class="empty">{{ 'tradeBot.signals.openEmpty' | translateContent }}</p>
      } @else {
        <div class="row">
          @for (v of items(); track v.s.id) {
            <!-- Lệch rule 2.5 có chủ đích: mục danh sách dạng thẻ có nhiều dòng, không phải nút thao tác. -->
            <button type="button" class="item" (click)="pick.emit(v.s)">
              <span class="top">
                <span class="coin">{{ v.s.instrumentId }}</span>
                <span class="side side--{{ v.s.side }}">{{ v.s.side }}</span>
              </span>
              <span class="plan">{{ v.plan }}</span>
              <span class="bar" aria-hidden="true">
                <span class="dot dot--sl" [style.left.%]="v.bar.sl"></span>
                <span class="dot dot--entry" [style.left.%]="v.bar.entry"></span>
                @if (v.bar.tp !== null) {
                  <span class="dot dot--tp" [style.left.%]="v.bar.tp"></span>
                }
                @if (v.bar.price !== null) {
                  <span class="dot dot--price" [style.left.%]="v.bar.price"></span>
                }
              </span>
              <span class="status">{{ v.s.setupCode }}@v{{ v.s.version }} · {{ v.s.status === 'ENTERED' ? ('tradeBot.signals.entered' | translateContent) : ('tradeBot.signals.pending' | translateContent) }}</span>
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class OpenSignalsComponent {
  readonly signals = input.required<readonly Signal[]>();
  readonly pick = output<Signal>();
  protected readonly items = computed(() => this.signals().map((s) => ({ s, plan: planText(s), bar: priceBar(s) })));
  protected readonly pending = computed(() => this.signals().filter((s) => s.status === 'PENDING_ENTRY').length);
}

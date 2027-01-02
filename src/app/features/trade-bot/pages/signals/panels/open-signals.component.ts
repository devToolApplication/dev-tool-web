import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { StatItem } from '@shared/ui/data-display/stat-strip/stat-strip.component';
import type { Signal } from '../../../models/signal/signal.model';
import { priceText } from '../../../utils/price-text';

/** Tín hiệu đang mở: mỗi thẻ ghi rõ giá vào, cắt lỗ, chốt lời. */
@Component({
  selector: 'tb-open-signals',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    section { display: grid; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 1.0625rem; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
    @media (min-width: 768px) { .grid { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); } }
    .item { text-align: start; padding: 14px 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 10px; cursor: pointer; font: inherit; color: inherit; min-width: 0; }
    .item:hover, .item:focus-visible { border-color: var(--app-link); }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .coin { font-size: 1rem; font-weight: 700; }
    .side { padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; }
    .side--BUY { color: var(--app-ok-text); background: var(--app-ok-bg); }
    .side--SELL { color: var(--app-bad-text); background: var(--app-bad-bg); }
    .status { margin-inline-start: auto; color: var(--app-text-muted); font-size: 0.8125rem; }
    .prices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .price { display: grid; gap: 2px; padding: 8px; border-radius: 8px; background: var(--app-surface-soft); font-size: 0.75rem; color: var(--app-text-muted); }
    .price b { color: var(--app-text); font-size: 0.9375rem; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .price--sl b { color: var(--app-bad-text); }
    .price--tp b { color: var(--app-ok-text); }
    .setup { font-size: 0.75rem; color: var(--app-text-muted); overflow-wrap: anywhere; }
    .grade { display: grid; justify-items: start; gap: var(--app-space-1); min-width: 0; }
    .grade__comment { min-width: 0; color: var(--app-text-muted); font-size: var(--app-font-size-xs); line-height: 1.4; overflow-wrap: anywhere; }
    .empty { margin: 0; font-size: 0.875rem; color: var(--app-text-muted); }
  `,
  template: `
    <section [attr.aria-label]="'tradeBot.signals.openAria' | translateContent">
      <app-stat-strip [items]="stats()"></app-stat-strip>
      @if (error()) {
        <app-error-state [message]="error()!" [compact]="true" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
      } @else if (items().length === 0) {
        <p class="empty">{{ 'tradeBot.signals.openEmpty' | translateContent }}</p>
      } @else {
        <div class="grid">
          @for (v of items(); track v.s.id) {
            <!-- Lệch rule 2.5 có chủ đích: mục danh sách dạng thẻ có nhiều dòng, không phải nút thao tác. -->
            <button type="button" class="item" (click)="pick.emit(v.s)">
              <span class="top">
                <span class="coin">{{ v.s.instrumentId }}</span>
                <span class="side side--{{ v.s.side }}">{{ 'tradeBot.side.' + v.s.side | translateContent }}</span>
                <span class="status">{{ v.s.status === 'ENTERED' ? ('tradeBot.signals.entered' | translateContent) : ('tradeBot.signals.pending' | translateContent) }}</span>
              </span>
              <span class="prices">
                @for (p of v.prices; track p.kind) {
                  <span class="price price--{{ p.kind }}">{{ 'tradeBot.signals.price.' + p.kind | translateContent }}<b>{{ p.value }}</b></span>
                }
              </span>
              <span class="setup">{{ v.s.setupCode }}&#64;v{{ v.s.version }}</span>
              @if (v.s.grade; as grade) {
                <span class="grade">
                  <app-badge [label]="'tradeBot.signals.grade.' + grade.level" variant="info" size="sm"></app-badge>
                  <span class="grade__comment">{{ grade.comment }}</span>
                </span>
              }
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class OpenSignalsComponent {
  readonly signals = input.required<readonly Signal[]>();
  readonly error = input<string | null>(null);
  readonly pick = output<Signal>();
  readonly retry = output<void>();
  protected readonly items = computed(() => this.signals().map((s) => ({
    s,
    prices: [
      { kind: 'entry', value: priceText(s.entry) },
      { kind: 'sl', value: priceText(s.sl) },
      { kind: 'tp', value: s.tp === null ? '—' : priceText(s.tp) },
    ],
  })));
  protected readonly pending = computed(() => this.signals().filter((s) => s.status === 'PENDING_ENTRY').length);
  protected readonly stats = computed<readonly StatItem[]>(() => [
    { label: 'tradeBot.signals.openLabel', value: this.signals().length },
    { label: 'tradeBot.signals.pendingLabel', value: this.pending() },
  ]);
}

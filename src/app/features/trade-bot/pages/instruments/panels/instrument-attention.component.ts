import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Instrument, InstrumentStats } from '../../../models/instrument/instrument.model';

/** Khối "Cần xử lý": coin lỗi đồng bộ hoặc chậm, kèm nút tải lại. Ẩn khi không có gì. */
@Component({
  selector: 'tb-instrument-attention',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); }
    h2 { margin: 0; padding: 12px 16px; font-size: 0.9375rem; }
    ul { margin: 0; padding: 0; list-style: none; }
    li { display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-top: 1px solid var(--app-border); }
    .text { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 0.875rem; }
    .more { margin: 0; padding: 10px 16px; border-top: 1px solid var(--app-border); font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    @if (error()) {
      <app-alert variant="warning" [message]="error()!"></app-alert>
    }
    @if (total() > 0) {
      <section class="card">
        <h2>{{ 'tradeBot.instruments.attention.title' | translateContent }} ({{ total() }})</h2>
        <ul>
          @for (i of rows(); track i.id) {
            <li>
              <app-chip [label]="'tradeBot.instruments.attention.' + (i.syncState === 'ERROR' ? 'error' : 'stale') | translateContent" [variant]="i.syncState === 'ERROR' ? 'danger' : 'warning'"></app-chip>
              <span class="text"><b>{{ i.symbol }}</b> {{ 'tradeBot.instruments.attention.' + (i.syncState === 'ERROR' ? 'errorText' : 'staleText') | translateContent }}</span>
              @if (canResync()) {
                <app-button variant="secondary" size="sm" label="tradeBot.instruments.resyncAction" (buttonClick)="resync.emit(i)"></app-button>
              }
            </li>
          }
        </ul>
        @if (total() > rows().length) {
          <p class="more">{{ 'tradeBot.instruments.attention.more' | translateContent }}</p>
        }
      </section>
    }
  `,
})
export class InstrumentAttentionComponent {
  readonly rows = input.required<readonly Instrument[]>();
  readonly stats = input<InstrumentStats | null>(null);
  readonly error = input<string | null>(null);
  readonly canResync = input(false);
  readonly resync = output<Instrument>();

  protected readonly total = computed(() => {
    const s = this.stats();
    return Math.max(this.rows().length, s ? s.errors + s.stale : 0);
  });
}

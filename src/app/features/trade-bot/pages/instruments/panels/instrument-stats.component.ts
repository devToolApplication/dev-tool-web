import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { InstrumentStats } from '../../../models/instrument/instrument.model';
import { statTones } from '../instruments.vm';
import type { StatTone } from '../instruments.vm';

interface Card {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly tone: StatTone;
}

/** 4 thẻ đầu trang: Coin đang bật, Đang tải lịch sử, Dữ liệu chậm, Lỗi đồng bộ. */
@Component({
  selector: 'tb-instrument-stats',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; gap: 12px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (min-width: 900px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    .card { padding: 14px 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 4px; min-width: 0; }
    .card--warning { border-color: var(--app-warn-text); }
    .card--danger { border-color: var(--app-bad); }
    .label { font-size: 0.75rem; color: var(--app-text-muted); }
    .value { font-size: 1.5rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .card--warning .value { color: var(--app-warn-text); }
    .card--danger .value { color: var(--app-bad); }
  `,
  template: `
    @if (error()) {
      <app-error-state [message]="error()!"></app-error-state>
    } @else if (stats(); as s) {
      <div class="grid" role="list">
        @for (c of cards(); track c.key) {
          <div class="card" role="listitem" [class.card--warning]="c.tone === 'warning'" [class.card--danger]="c.tone === 'danger'">
            <span class="label">{{ c.label | translateContent }}</span>
            <span class="value">{{ c.value }}</span>
          </div>
        }
      </div>
    } @else {
      <app-skeleton-card></app-skeleton-card>
    }
  `,
})
export class InstrumentStatsComponent {
  readonly stats = input<InstrumentStats | null>(null);
  readonly error = input<string | null>(null);
  protected readonly cards = computed<Card[]>(() => {
    const s = this.stats();
    if (!s) return [];
    const t = statTones(s);
    return [
      { key: 'active', label: 'tradeBot.instruments.stat.active', value: `${s.active} / ${s.total}`, tone: t.active },
      { key: 'backfilling', label: 'tradeBot.instruments.stat.backfilling', value: String(s.backfilling), tone: t.backfilling },
      { key: 'stale', label: 'tradeBot.instruments.stat.stale', value: String(s.stale), tone: t.stale },
      { key: 'errors', label: 'tradeBot.instruments.stat.errors', value: String(s.errors), tone: t.errors },
    ];
  });
}

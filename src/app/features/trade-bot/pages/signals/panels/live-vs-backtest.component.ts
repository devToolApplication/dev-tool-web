import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatR } from '@shared/utils/number-format';
import type { LiveSummaryRow } from '../../../models/signal/signal.model';
import { liveTone } from '../signals.vm';

interface Vm {
  readonly key: string;
  readonly name: string;
  readonly win: string;
  readonly oosWin: string;
  readonly avgR: string;
  readonly oosAvgR: string;
  readonly signals: number;
  readonly bad: boolean;
  readonly good: boolean;
}

const pct = (v: number | null): string => (v === null ? '—' : `${v.toFixed(1)}%`);
const r = (v: number | null): string => (v === null ? '—' : formatR(v));

/** Mỗi setup một dòng: thực tế so với ngoài mẫu; chênh xấu có màu cảnh báo và chữ kèm theo. */
@Component({
  selector: 'tb-live-vs-backtest',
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
      <h3>{{ 'tradeBot.signals.liveVsTitle' | translateContent }}</h3>
      @if (error()) {
        <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
      } @else if (rows().length === 0) {
        <p class="empty">{{ 'tradeBot.signals.liveVsEmpty' | translateContent }}</p>
      } @else {
        <app-table [config]="config()" [rows]="rows()"></app-table>
      }
    </section>
  `,
})
export class LiveVsBacktestComponent {
  private readonly i18n = inject(I18nService);

  readonly data = input.required<readonly LiveSummaryRow[]>();
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly rows = computed<Vm[]>(() =>
    this.data().map((d) => {
      const tone = liveTone(d);
      return { key: `${d.setupCode}@${d.version}`, name: `${d.setupCode}@v${d.version}`, win: pct(d.liveWinRatePct), oosWin: pct(d.oosWinRatePct), avgR: r(d.liveAvgR), oosAvgR: r(d.oosAvgR), signals: d.signals, bad: tone === 'danger', good: tone === 'ok' };
    }),
  );
  protected readonly config = computed<TableConfig<Vm>>(() => {
    this.i18n.language();
    const worse = this.i18n.t('tradeBot.signals.worse');
    return {
      rowKey: (v) => v.key,
      rowClass: (v) => (v.bad ? 'is-danger' : null),
      columns: [
        { key: 'name', header: 'tradeBot.signals.col.setup', type: 'text', mono: true, value: (v) => (v.bad ? `${v.name} · ${worse}` : v.name), mobilePriority: 1 },
        { key: 'win', header: 'tradeBot.signals.liveWin', type: 'number', align: 'end', mono: true, value: (v) => v.win, mobilePriority: 2 },
        { key: 'oosWin', header: 'tradeBot.signals.oosWin', type: 'number', align: 'end', mono: true, value: (v) => v.oosWin, hideBelow: 'md' },
        { key: 'avgR', header: 'tradeBot.signals.liveR', type: 'number', align: 'end', mono: true, value: (v) => v.avgR, mobilePriority: 3 },
        { key: 'oosAvgR', header: 'tradeBot.signals.oosR', type: 'number', align: 'end', mono: true, value: (v) => v.oosAvgR, hideBelow: 'md' },
        { key: 'signals', header: 'tradeBot.signals.count', type: 'number', align: 'end', mono: true, value: (v) => String(v.signals), hideBelow: 'md' },
      ],
    };
  });
}

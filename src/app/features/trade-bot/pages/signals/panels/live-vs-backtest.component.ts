import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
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
    .wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
    th, td { padding: 8px 10px; text-align: end; white-space: nowrap; }
    th:first-child, td:first-child { text-align: start; }
    th { color: var(--app-text-muted); font-weight: 500; border-bottom: 1px solid var(--app-border); }
    td { font-variant-numeric: tabular-nums; }
    .name { font-family: ui-monospace, monospace; }
    .bad td { color: var(--app-bad); }
    .good td.live { color: var(--app-ok); }
    .flag { margin-inline-start: 6px; font-size: 0.75rem; font-weight: 600; font-family: system-ui, sans-serif; }
    .empty { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.signals.liveVsTitle' | translateContent }}</h3>
      @if (error()) {
        <app-error-state [message]="error()!"></app-error-state>
      } @else if (rows().length === 0) {
        <p class="empty">{{ 'tradeBot.signals.liveVsEmpty' | translateContent }}</p>
      } @else {
        <div class="wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{{ 'tradeBot.signals.col.setup' | translateContent }}</th>
                <th scope="col">{{ 'tradeBot.signals.liveWin' | translateContent }}</th>
                <th scope="col">{{ 'tradeBot.signals.oosWin' | translateContent }}</th>
                <th scope="col">{{ 'tradeBot.signals.liveR' | translateContent }}</th>
                <th scope="col">{{ 'tradeBot.signals.oosR' | translateContent }}</th>
                <th scope="col">{{ 'tradeBot.signals.count' | translateContent }}</th>
              </tr>
            </thead>
            <tbody>
              @for (v of rows(); track v.key) {
                <tr [class.bad]="v.bad" [class.good]="v.good">
                  <td class="name">
                    {{ v.name }}
                    @if (v.bad) {
                      <span class="flag">{{ 'tradeBot.signals.worse' | translateContent }}</span>
                    }
                  </td>
                  <td class="live">{{ v.win }}</td>
                  <td>{{ v.oosWin }}</td>
                  <td class="live">{{ v.avgR }}</td>
                  <td>{{ v.oosAvgR }}</td>
                  <td>{{ v.signals }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class LiveVsBacktestComponent {
  readonly data = input.required<readonly LiveSummaryRow[]>();
  readonly error = input<string | null>(null);
  protected readonly rows = computed<Vm[]>(() =>
    this.data().map((d) => {
      const tone = liveTone(d);
      return { key: `${d.setupCode}@${d.version}`, name: `${d.setupCode}@v${d.version}`, win: pct(d.liveWinRatePct), oosWin: pct(d.oosWinRatePct), avgR: r(d.liveAvgR), oosAvgR: r(d.oosAvgR), signals: d.signals, bad: tone === 'danger', good: tone === 'ok' };
    }),
  );
}

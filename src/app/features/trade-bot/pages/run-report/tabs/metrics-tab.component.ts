import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatDate } from '@shared/utils/date-time';
import { formatNumber, formatPercent, formatR, formatSigned } from '@shared/utils/number-format';
import type { ExitReasonRow, RunMetrics, StabilityRow, WindowRow, YearRow } from '../../../models/run/run.model';
import { STABILITY_WARN, toDrawdownSeries, toEquitySeries } from '../run-report.vm';

@Component({
  selector: 'tb-run-metrics-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (metrics(); as m) {
      <section class="card">
        <h3 class="card__h">{{ 'tradeBot.runReport.equity' | translateContent }}</h3>
        <app-line-chart [series]="equity()" [height]="220" ariaLabel="tradeBot.runReport.equity"></app-line-chart>
        <h3 class="card__h card__h--sp">{{ 'tradeBot.runReport.drawdown' | translateContent }}</h3>
        <app-line-chart [series]="drawdown()" [height]="140" [compact]="true" ariaLabel="tradeBot.runReport.drawdown"></app-line-chart>
      </section>
      <div class="grid">
        <section class="card">
          <h3 class="card__h">{{ 'tradeBot.runReport.byYear' | translateContent }}</h3>
          <app-table [config]="yearConfig" [rows]="m.byYear"></app-table>
        </section>
        <section class="card">
          <h3 class="card__h">{{ 'tradeBot.runReport.exitReasons' | translateContent }}</h3>
          <app-table [config]="exitConfig" [rows]="m.exitReasons"></app-table>
        </section>
        <section class="card card--wide">
          <h3 class="card__h">{{ 'tradeBot.runReport.byWindow' | translateContent }}</h3>
          <app-table [config]="windowConfig()" [rows]="m.byWindow"></app-table>
        </section>
        <section class="card card--wide">
          <h3 class="card__h">{{ 'tradeBot.runReport.stability' | translateContent }}</h3>
          <app-table [config]="stabilityConfig" [rows]="m.stability"></app-table>
        </section>
      </div>
    } @else {
      <app-empty-state title="tradeBot.runReport.noMetrics" description="tradeBot.runReport.noMetricsHint"></app-empty-state>
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    .grid { display: grid; gap: 16px; }
    @media (min-width: 768px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .card--wide { grid-column: 1 / -1; } }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); min-width: 0; }
    .card__h { margin: 0 0 12px; font-size: 14px; font-weight: 600; }
    .card__h--sp { margin-top: 16px; }
  `,
})
export class RunMetricsTabComponent {
  private readonly i18n = inject(I18nService);
  readonly metrics = input<RunMetrics | null>(null);
  /** Bằng chứng `WINDOW` tô dòng cửa sổ. */
  readonly highlightWindow = input<string | null>(null);

  protected readonly equity = computed(() => toEquitySeries(this.metrics()?.curve ?? [], this.i18n.t('tradeBot.runReport.equity')));
  protected readonly drawdown = computed(() => toDrawdownSeries(this.metrics()?.curve ?? [], this.i18n.t('tradeBot.runReport.drawdown')));

  protected readonly yearConfig: TableConfig<YearRow> = {
    rowKey: (r) => String(r.year),
    mobileLayout: 'scroll',
    columns: [
      { key: 'year', header: 'tradeBot.runReport.col.year', type: 'text', value: (r) => String(r.year), mono: true, mobilePriority: 1 },
      { key: 'trades', header: 'tradeBot.runReport.col.trades', type: 'number', value: (r) => formatNumber(r.trades), align: 'end', mono: true },
      { key: 'totalR', header: 'tradeBot.runReport.col.totalR', type: 'number', value: (r) => formatR(r.totalR), align: 'end', mono: true, tone: (r) => ((r.totalR ?? 0) < 0 ? 'danger' : null) },
      { key: 'returnPct', header: 'tradeBot.runReport.col.returnPct', type: 'number', value: (r) => formatSigned(r.returnPct, 1, '%'), align: 'end', mono: true, tone: (r) => (r.returnPct < 0 ? 'danger' : null) },
    ],
  };
  protected readonly exitConfig: TableConfig<ExitReasonRow> = {
    rowKey: (r) => r.reason,
    mobileLayout: 'scroll',
    columns: [
      { key: 'reason', header: 'tradeBot.runReport.col.reason', type: 'text', value: (r) => r.reason, mono: true, mobilePriority: 1 },
      { key: 'count', header: 'tradeBot.runReport.col.count', type: 'number', value: (r) => formatNumber(r.count), align: 'end', mono: true },
      { key: 'sharePct', header: 'tradeBot.runReport.col.share', type: 'number', value: (r) => formatPercent(r.sharePct), align: 'end', mono: true },
    ],
  };
  protected readonly windowConfig = computed<TableConfig<WindowRow>>(() => ({
    rowKey: (r) => r.window,
    mobileLayout: 'scroll',
    rowClass: (r) => (r.window === this.highlightWindow() ? 'is-highlight' : null),
    columns: [
      { key: 'window', header: 'tradeBot.runReport.col.window', type: 'text', value: (r) => r.window, mono: true, mobilePriority: 1 },
      { key: 'range', header: 'tradeBot.runReport.col.range', type: 'text', value: (r) => `${formatDate(r.from)} → ${formatDate(r.to)}`, hideBelow: 'md' },
      { key: 'trades', header: 'tradeBot.runReport.col.trades', type: 'number', value: (r) => formatNumber(r.trades), align: 'end', mono: true },
      { key: 'returnPct', header: 'tradeBot.runReport.col.returnPct', type: 'number', value: (r) => formatSigned(r.returnPct, 1, '%'), align: 'end', mono: true, tone: (r) => (r.returnPct < 0 ? 'danger' : null) },
    ],
  }));
  protected readonly stabilityConfig: TableConfig<StabilityRow> = {
    rowKey: (r) => r.param,
    mobileLayout: 'scroll',
    rowClass: (r) => (r.stability < STABILITY_WARN ? 'is-warning' : null),
    columns: [
      { key: 'param', header: 'tradeBot.runReport.col.param', type: 'text', value: (r) => r.param, mono: true, mobilePriority: 1 },
      { key: 'chosen', header: 'tradeBot.runReport.col.chosen', type: 'text', value: (r) => String(r.chosen), align: 'end', mono: true },
      { key: 'stability', header: 'tradeBot.runReport.col.stability', type: 'number', value: (r) => formatNumber(r.stability, 2), align: 'end', mono: true, tone: (r) => (r.stability < STABILITY_WARN ? 'warning' : null) },
    ],
  };
}

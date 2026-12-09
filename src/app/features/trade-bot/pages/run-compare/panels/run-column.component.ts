import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatNumber, formatPercent, formatR } from '@shared/utils/number-format';
import type { CompareSide } from '../../../stores/compare.store';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import type { CompareMetricRow } from '../run-compare.vm';

/** Một cột của màn So sánh: header run, verdict, check và chỉ số (cột B kèm chênh so với A). */
@Component({
  selector: 'tb-compare-run-column',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .col { display: grid; gap: 12px; padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .tag { padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 0.75rem; border: 1px solid var(--app-border); color: var(--app-text); }
    .name { font-weight: 650; min-width: 0; overflow-wrap: anywhere; }
    .lnk { color: var(--app-link); font-size: 0.8125rem; }
    dl { margin: 0; display: grid; gap: 6px; }
    .m { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; align-items: baseline; font-size: 0.875rem; }
    .m dt { color: var(--app-text-muted); }
    .m dd { margin: 0; font-family: var(--app-font-mono); }
    .review { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
  `,
  template: `
    <section class="col" [attr.aria-label]="label()">
      <div class="head">
        <span class="tag">{{ label() }}</span>
        <span class="name num">{{ side().run.setupCode }} v{{ side().run.version }} · {{ side().run.runId }}</span>
        <tb-verdict-badge [pass]="side().run.pass" size="sm"></tb-verdict-badge>
      </div>
      <a class="lnk" [routerLink]="report().path" [queryParams]="report().queryParams">{{ 'tradeBot.compare.openReport' | translateContent }}</a>
      @if (side().run.checks.length) {
        <tb-check-chip-row [checks]="side().run.checks" [compact]="true"></tb-check-chip-row>
      }
      <dl>
        @for (m of metrics(); track m.key) {
          <div class="m">
            <dt>{{ m.labelKey | translateContent }}</dt>
            <dd>{{ fmt(m) }}</dd>
            @if (showDelta()) {
              <tb-metric-delta [value]="m.delta" [betterWhen]="m.betterWhen" [digits]="m.format === 'number' ? 2 : m.format === 'int' ? 0 : 1"></tb-metric-delta>
            } @else {
              <span></span>
            }
          </div>
        }
      </dl>
      @if (side().review; as r) {
        <p class="review"><b>{{ 'tradeBot.compare.reviewSummary' | translateContent }}:</b> {{ r.summary }}</p>
      }
    </section>
  `,
})
export class CompareRunColumnComponent {
  readonly label = input.required<string>();
  readonly side = input.required<CompareSide>();
  readonly metrics = input.required<readonly CompareMetricRow[]>();
  /** `a` hoặc `b`: cột này đọc giá trị phía nào của từng dòng chỉ số. */
  readonly which = input<'a' | 'b'>('a');
  readonly showDelta = input(false);

  protected report() {
    return TRADE_BOT_ROUTES.run(this.side().run.runId, { tab: 'metrics' });
  }

  protected fmt(m: CompareMetricRow): string {
    const v = this.which() === 'a' ? m.a : m.b;
    return m.format === 'percent' ? formatPercent(v) : m.format === 'r' ? formatR(v) : formatNumber(v, m.format === 'int' ? 0 : 2);
  }
}

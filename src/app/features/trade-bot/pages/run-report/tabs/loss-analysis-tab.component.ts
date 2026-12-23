import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatNumber, formatPercent, formatR } from '@shared/utils/number-format';
import type { LossAnalysis, LossFinding, LossGroup } from '../../../models/run/run.model';
import { interpolate } from '../../../utils/interpolate';

export interface LossGroupRef {
  readonly dimension: string;
  readonly bucket: string;
}

/** `TradeListQuery` của BE chỉ lọc được ba chiều này; chiều khác trả null. */
export function tradeFilterFor(ref: LossGroupRef): Record<string, string> | null {
  return ref.dimension === 'exitReason' || ref.dimension === 'instrument' || ref.dimension === 'year' ? { [ref.dimension]: ref.bucket } : null;
}

/** Nhóm "kém": tổng R âm và chiếm từ 30% lệnh thua trở lên. */
export const LOSS_DANGER_SHARE = 30;

export function isDangerGroup(g: LossGroup): boolean {
  return g.totalR < 0 && g.shareOfLossesPct >= LOSS_DANGER_SHARE;
}

@Component({
  selector: 'tb-loss-analysis-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton-table [rows]="4"></app-skeleton-table>
    } @else if (error()) {
      <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
    } @else if (analysis(); as a) {
      @if (a.findings.length) {
        <section class="card card--find" aria-labelledby="tb-loss-find">
          <h3 id="tb-loss-find" class="card__h">{{ 'tradeBot.runReport.loss.findings' | translateContent }}</h3>
          <ul class="find">
            @for (f of a.findings; track f.dimension + f.bucket) {
              <li>
                <span>{{ findingText(f) }}</span>
                @if (filterable(f)) {
                  <app-button variant="ghost" size="sm" label="tradeBot.runReport.loss.viewTrades" (buttonClick)="viewTrades.emit(f)"></app-button>
                }
              </li>
            }
          </ul>
        </section>
      }
      @for (d of a.dimensions; track d.dimension) {
        <section class="card" [attr.data-dimension]="d.dimension">
          <h3 class="card__h">{{ 'tradeBot.runReport.loss.dim.' + d.dimension | translateContent }}</h3>
          <app-table [config]="config(d.dimension)" [rows]="d.groups">
            <ng-template appTableCell="actions" let-row>
              <span class="acts">
                @if (filterable({ dimension: d.dimension, bucket: row.bucket })) {
                  <app-button variant="ghost" size="sm" label="tradeBot.runReport.loss.viewTrades" (buttonClick)="viewTrades.emit({ dimension: d.dimension, bucket: row.bucket })"></app-button>
                }
                <app-button variant="ghost" size="sm" label="tradeBot.runReport.loss.comment" (buttonClick)="comment.emit({ dimension: d.dimension, bucket: row.bucket })"></app-button>
              </span>
            </ng-template>
          </app-table>
        </section>
      }
    } @else {
      <app-empty-state title="tradeBot.runReport.loss.empty"></app-empty-state>
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); min-width: 0; }
    .card--find { border-color: var(--app-warning, var(--app-border)); }
    .card__h { margin: 0 0 12px; font-size: 14px; font-weight: 600; }
    .find { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
    .find li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
    .acts { display: inline-flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
  `,
})
export class LossAnalysisTabComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly i18n = inject(I18nService);
  readonly analysis = input<LossAnalysis | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  /** Bằng chứng `LOSS_GROUP`: cuộn tới và tô nhóm. */
  readonly highlight = input<LossGroupRef | null>(null);
  readonly viewTrades = output<LossGroupRef | LossFinding>();
  readonly comment = output<LossGroupRef>();
  readonly retry = output<void>();

  private readonly configs = new Map<string, TableConfig<LossGroup>>();

  constructor() {
    effect(() => {
      const h = this.highlight();
      if (!h || !this.analysis()) return;
      queueMicrotask(() => this.host.nativeElement.querySelector(`[data-dimension="${h.dimension}"]`)?.scrollIntoView?.({ block: 'center' }));
    });
  }


  protected filterable(ref: LossGroupRef): boolean {
    return tradeFilterFor(ref) !== null;
  }

  protected findingText(f: LossFinding): string {
    return interpolate(this.i18n.t('tradeBot.runReport.loss.finding'), {
      dimension: this.i18n.t(`tradeBot.runReport.loss.dim.${f.dimension}`),
      bucket: f.bucket,
      trades: f.trades,
      avgR: formatR(f.avgR),
      overall: formatR(f.overallAvgR),
    });
  }

  protected config(dimension: string): TableConfig<LossGroup> {
    const h = this.highlight();
    const key = `${dimension}|${h?.dimension}|${h?.bucket}`;
    let c = this.configs.get(key);
    if (!c) {
      c = {
        rowKey: (r) => r.bucket,
        mobileLayout: 'cards',
        rowClass: (r) => (h && h.dimension === dimension && h.bucket === r.bucket ? 'is-highlight' : isDangerGroup(r) ? 'is-danger' : null),
        columns: [
          { key: 'label', header: 'tradeBot.runReport.col.group', type: 'text', value: (r) => r.label, mobilePriority: 1, width: 'minmax(56px, 1fr)' },
          { key: 'count', header: 'tradeBot.runReport.col.trades', type: 'number', value: (r) => formatNumber(r.count), align: 'end', mono: true, width: '64px' },
          { key: 'winRatePct', header: 'tradeBot.runReport.col.winRate', type: 'number', value: (r) => formatPercent(r.winRatePct), align: 'end', mono: true, width: '76px', hideBelow: 'xl' },
          { key: 'avgR', header: 'tradeBot.runReport.col.avgR', type: 'number', value: (r) => formatR(r.avgR), align: 'end', mono: true, width: '76px', hideBelow: 'xl' },
          { key: 'totalR', width: '96px', header: 'tradeBot.runReport.col.totalR', type: 'number', value: (r) => formatR(r.totalR), align: 'end', mono: true, mobilePriority: 2, tone: (r) => (r.totalR < 0 ? 'danger' : null) },
          { key: 'shareOfLossesPct', header: 'tradeBot.runReport.col.shareLoss', type: 'number', value: (r) => formatPercent(r.shareOfLossesPct), align: 'end', mono: true, width: '84px', hideBelow: 'xl' },
          { key: 'actions', header: 'tradeBot.runReport.col.actions', type: 'custom', customTemplateKey: 'actions', align: 'end', width: '112px', mobilePriority: 3 },
        ],
      };
      this.configs.set(key, c);
    }
    return c;
  }
}

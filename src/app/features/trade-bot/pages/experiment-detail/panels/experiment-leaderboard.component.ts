import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatPercent } from '@shared/utils/number-format';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import type { LeaderboardRow } from '../../../models/experiment/experiment.model';

const num = (v: number | null, d = 2): string => (v === null ? '—' : v.toFixed(d));

export const LEADERBOARD_CONFIG: TableConfig<LeaderboardRow> = {
  rowKey: (r) => r.runId,
  mobileLayout: 'cards',
  emptyTitle: 'tradeBot.experiments.leaderboardEmpty',
  rowClass: (r) => (r.pass ? 'is-highlight' : null),
  columns: [
    { key: 'rank', header: 'tradeBot.experiments.col.rank', type: 'custom', customTemplateKey: 'rank', width: '56px', mobilePriority: 1 },
    { key: 'setup', header: 'tradeBot.experiments.col.setup', type: 'text', value: (r) => `${r.setupCode} · v${r.version}`, mono: true, mobilePriority: 1, width: '1.4fr' },
    { key: 'calmar', header: 'Calmar', type: 'number', cardAside: true, value: (r) => num(r.calmar), align: 'end', mono: true, mobilePriority: 2 },
    { key: 'cagr', header: 'CAGR', type: 'number', cardAside: true, mobilePriority: 2, value: (r) => (r.cagrPct === null ? '—' : formatPercent(r.cagrPct, 1)), align: 'end', mono: true },
    { key: 'maxDd', header: 'tradeBot.experiments.col.drawdown', type: 'number', value: (r) => (r.maxDrawdownPct === null ? '—' : formatPercent(r.maxDrawdownPct, 1)), align: 'end', mono: true, hideBelow: 'md' },
    { key: 'checks', header: 'tradeBot.experiments.col.checks', type: 'custom', customTemplateKey: 'checks', mobilePriority: 3, width: '1.6fr' },
  ],
};

/** Bảng xếp hạng: top 1 tô nổi bật (`is-highlight`), mỗi dòng kèm chip check trượt. */
@Component({
  selector: 'tb-experiment-leaderboard',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 1rem; }
    .chips { display: flex; flex-wrap: wrap; gap: 4px; }
    a { color: var(--app-link); text-decoration: underline; }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.experiments.leaderboard' | translateContent }}</h3>
      <app-table [config]="config" [rows]="rows()" [error]="error()" [clickableRows]="false" (retry)="retry.emit()">
        <ng-template appTableCell="rank" let-row>
          <a [routerLink]="runLink(row.runId)">#{{ rankOf(row) }}</a>
        </ng-template>
        <ng-template appTableCell="checks" let-row>
          @if (row.pass) {
            <app-chip [label]="'tradeBot.experiments.passAll' | translateContent" variant="success"></app-chip>
          } @else {
            <span class="chips">
              @for (c of row.failedChecks; track c) {
                <app-chip [label]="'tradeBot.check.' + c | translateContent" variant="danger"></app-chip>
              }
            </span>
          }
        </ng-template>
      </app-table>
    </section>
  `,
})
export class ExperimentLeaderboardComponent {
  readonly rows = input.required<readonly LeaderboardRow[]>();
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
  protected readonly config = LEADERBOARD_CONFIG;
  protected rankOf(r: LeaderboardRow): number {
    return this.rows().indexOf(r) + 1;
  }
  protected runLink(id: string): string {
    return TRADE_BOT_ROUTES.run(id).path;
  }
}

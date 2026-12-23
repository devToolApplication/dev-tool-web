import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toCheckVm } from '../../../models/run/check';
import type { SetupRow } from '../../../models/setup/setup.model';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';

/** Ô run mới nhất: đang chạy hiện tiến độ, đã xong hiện verdict và các check trượt. */
@Component({
  selector: 'tb-latest-run-cell',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .run { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
    .run--running { flex-direction: column; align-items: stretch; }
    .run__link { color: var(--app-link); font-size: 12px; }
    .run__fail { font-size: 11px; color: var(--app-bad); }
    .muted { color: var(--app-text-muted); }
  `,
  template: `
    @if (run(); as run) {
      @if (isRunning()) {
        <div class="run run--running">
          <a class="run__link" [routerLink]="routes.run(run.runId).path">{{ run.runId }}</a>
          <app-progress-meter [value]="run.progressPct ?? 0" size="sm" [showValue]="true" [label]="'tradeBot.setups.running' | translateContent"></app-progress-meter>
        </div>
      } @else {
        <div class="run">
          <tb-verdict-badge [pass]="run.pass" size="sm"></tb-verdict-badge>
          <a class="run__link num" [routerLink]="routes.run(run.runId).path">{{ run.runId }}</a>
          @for (c of failed(); track c.key) {
            <span class="run__fail">{{ c.labelKey | translateContent }} {{ c.valueText }}</span>
          }
        </div>
      }
    } @else {
      <span class="muted">{{ 'tradeBot.setups.noRun' | translateContent }}</span>
    }
  `,
})
export class LatestRunCellComponent {
  readonly row = input.required<SetupRow>();
  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly run = computed(() => this.row().latestRun);
  protected readonly failed = computed(() =>
    (this.run()?.failedChecks ?? []).map((c) => toCheckVm({ key: c.name, value: c.actual, threshold: c.threshold, op: c.name === 'maxDrawdownPct' ? 'LTE' : 'GTE', pass: false })),
  );
  protected readonly isRunning = computed(() => this.run()?.status === 'RUNNING' || this.run()?.status === 'QUEUED');
}

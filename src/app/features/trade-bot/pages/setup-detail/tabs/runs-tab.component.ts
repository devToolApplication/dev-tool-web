import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { Run } from '../../../models/run/run.model';
import { SetupDetailStore } from '../../../stores/setup-detail.store';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import { buildRunsTableConfig } from '../setup-detail.vm';

/** Tab Runs: bảng run của setup, chọn tối đa hai run để so sánh. */
@Component({
  selector: 'tb-setup-runs-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .bar { margin: 8px 0; display: flex; justify-content: flex-end; }
    a { color: var(--app-link); }
  `,
  template: `
    @if (selectedKeys().length === 2) {
      <div class="bar"><app-button label="tradeBot.setupDetail.runs.compare" (buttonClick)="onCompare()"></app-button></div>
    }
    <app-table [config]="config" [rows]="store.runs()" [selectedKeys]="selectedKeys()" [clickableRows]="true" (selectionChange)="selectedKeys.set($event)" (rowClick)="openRun.emit($event)">
      <ng-template appTableCell="run" let-row><a [routerLink]="routes.run(row.runId).path" class="num">{{ row.runId }}</a></ng-template>
      <ng-template appTableCell="verdict" let-row><tb-verdict-badge [pass]="row.pass" [running]="row.status === 'RUNNING' || row.status === 'QUEUED'" size="sm"></tb-verdict-badge></ng-template>
    </app-table>
  `,
})
export class SetupRunsTabComponent {
  protected readonly store = inject(SetupDetailStore);
  private readonly i18n = inject(I18nService);

  readonly openRun = output<Run>();
  readonly compareRuns = output<readonly [string, string]>();

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly config = buildRunsTableConfig((key) => this.i18n.t(key));
  protected readonly selectedKeys = signal<string[]>([]);

  protected onCompare(): void {
    const [a, b] = this.selectedKeys();
    if (a && b) this.compareRuns.emit([a, b]);
  }
}

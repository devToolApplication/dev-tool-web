import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatR } from '@shared/utils/number-format';
import type { SetupCounts } from '../../../models/setup/setup.model';

@Component({
  selector: 'tb-setups-kpis',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="kpis">
      <app-summary-metric-card label="tradeBot.setups.kpi.approved" [value]="counts() ? counts()!.approved + ' / ' + counts()!.total : null" [loading]="loading()" density="compact"></app-summary-metric-card>
      <app-summary-metric-card label="tradeBot.setups.kpi.latestPass" [value]="counts() ? counts()!.latestPass + ' / ' + counts()!.total : null" [tone]="counts() && counts()!.latestPass > 0 ? 'success' : 'default'" [loading]="loading()" density="compact"></app-summary-metric-card>
      <app-summary-metric-card label="tradeBot.setups.kpi.live30" [value]="counts() ? counts()!.live30Signals + ' · ' + formatR(counts()!.live30R) : null" [loading]="loading()" density="compact"></app-summary-metric-card>
      <app-summary-metric-card label="tradeBot.setups.kpi.awaiting" [value]="counts() ? counts()!.awaitingAiThreads : null" [tone]="counts() && counts()!.awaitingAiThreads > 0 ? 'warning' : 'default'" [loading]="loading()" density="compact"></app-summary-metric-card>
    </div>
  `,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (min-width: 1024px) { .kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  `,
})
export class SetupsKpisComponent {
  readonly counts = input<SetupCounts | null>(null);
  readonly loading = input(false);
  protected readonly formatR = formatR;
}

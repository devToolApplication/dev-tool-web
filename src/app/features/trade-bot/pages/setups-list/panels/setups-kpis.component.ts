import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { StatItem } from '@shared/ui/data-display/stat-strip/stat-strip.component';
import { formatR } from '@shared/utils/number-format';
import type { SetupCounts } from '../../../models/setup/setup.model';

@Component({
  selector: 'tb-setups-kpis',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-stat-strip [items]="items()"></app-stat-strip>`,
})
export class SetupsKpisComponent {
  readonly counts = input<SetupCounts | null>(null);
  protected readonly items = computed<StatItem[]>(() => {
    const c = this.counts();
    return [
      { label: 'tradeBot.setups.kpi.approved', value: c ? `${c.approved} / ${c.total}` : null },
      { label: 'tradeBot.setups.kpi.latestPass', value: c ? `${c.latestPass} / ${c.total}` : null, tone: c && c.latestPass > 0 ? 'success' : 'default' },
      { label: 'tradeBot.setups.kpi.live30', value: c ? `${c.live30Signals} · ${formatR(c.live30R)}` : null },
      { label: 'tradeBot.setups.kpi.awaiting', value: c ? c.awaitingAiThreads : null, tone: c && c.awaitingAiThreads > 0 ? 'warning' : 'default' },
    ];
  });
}

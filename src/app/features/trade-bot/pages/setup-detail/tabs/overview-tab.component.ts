import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { StatItem } from '@shared/ui/data-display/stat-strip/stat-strip.component';
import { SetupDetailStore } from '../../../stores/setup-detail.store';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import { LIVE_VS_MIN_SIGNALS, buildLiveVsTableConfig, toApprovedRunMetrics, toLiveVsRows, toVersionTimelineVm } from '../setup-detail.vm';

/** Tab Tổng quan: phiên bản, tham số live, run đang duyệt, live vs backtest, ghi chú và run gần đây. */
@Component({
  selector: 'tb-setup-overview-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './overview-tab.component.html',
  styleUrl: './overview-tab.component.css',
})
export class SetupOverviewTabComponent {
  protected readonly store = inject(SetupDetailStore);
  private readonly i18n = inject(I18nService);

  readonly compareVersions = output<void>();

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly liveVsMinSignals = LIVE_VS_MIN_SIGNALS;
  protected readonly liveVsConfig = buildLiveVsTableConfig((key) => this.i18n.t(key));

  protected readonly timeline = computed(() => toVersionTimelineVm(this.store.versions(), this.store.setup()?.approvedVersion ?? null));
  protected readonly approvedVersion = computed(() => this.store.versions().find((v) => v.version === this.store.setup()?.approvedVersion) ?? null);
  protected readonly approvedRun = computed(() => {
    const id = this.approvedVersion()?.approvedRunId;
    return this.store.runs().find((r) => r.runId === id) ?? null;
  });
  protected readonly approvedMetrics = computed(() => {
    const run = this.approvedRun();
    return run ? toApprovedRunMetrics(run) : null;
  });
  protected readonly stats = computed<readonly StatItem[]>(() => {
    const metrics = this.approvedMetrics();
    return metrics ? [
      { label: 'tradeBot.check.cagrPct', value: metrics.cagr },
      { label: 'tradeBot.check.maxDrawdownPct', value: metrics.maxDrawdown },
      { label: 'tradeBot.check.profitableInstrumentsPct', value: metrics.profitableInstruments },
      { label: 'tradeBot.check.totalTrades', value: metrics.totalTrades },
    ] : [];
  });
  protected readonly liveVsRows = computed(() => {
    const lv = this.store.liveVsBacktest();
    return lv ? toLiveVsRows(lv) : [];
  });
  protected readonly latestNote = computed(() => this.store.notes()[0] ?? null);
  protected readonly recentRuns = computed(() => this.store.runs().slice(0, 4));
}

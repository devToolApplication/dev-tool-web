import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { formatDate } from '@shared/utils/date-time';
import type { Run } from '../../../models/run/run.model';
import { approveBlockedReason, toRunMetricStrip } from '../run-report.vm';

@Component({
  selector: 'tb-run-header',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <div class="head__title">
        <h2 class="head__h">
          <span class="num">{{ run().setupCode }} v{{ run().version }}</span> · <span class="num">{{ run().runId }}</span>
        </h2>
        <tb-verdict-badge [pass]="run().pass" [running]="running()"></tb-verdict-badge>
      </div>
      <p class="meta">
        {{ 'tradeBot.runMode.' + run().mode | translateContent }}
        @if (run().from && run().to) { · {{ fmtDate(run().from) }} → {{ fmtDate(run().to) }} }
        @if (run().instrumentCount !== null) { · {{ run().instrumentCount }} {{ 'tradeBot.runReport.coins' | translateContent }} }
        @if (run().paramSetCount !== null) { · {{ run().paramSetCount }} {{ 'tradeBot.runReport.paramSets' | translateContent }} }
        @if (run().finishedAt) { · {{ 'tradeBot.runReport.finishedAt' | translateContent }} {{ fmtDate(run().finishedAt) }} }
      </p>
      <div class="actions">
        <app-button variant="secondary" size="sm" label="tradeBot.runReport.reportHtml" [loading]="reportBusy()" [disabled]="run().status !== 'DONE'" (buttonClick)="report.emit()"></app-button>
        <app-button variant="secondary" size="sm" label="tradeBot.compare.with" (buttonClick)="compareWith.emit()"></app-button>
        <app-button variant="secondary" size="sm" label="tradeBot.runReport.openChart" (buttonClick)="openChart.emit()"></app-button>
        @if (run().status === 'DONE') {
          <tb-ai-job-button type="REVIEW_RUN" [target]="{ runId: run().runId }" [labelKey]="reviewLabel()"></tb-ai-job-button>
        }
        @if (canWrite()) {
          <app-button
            size="sm"
            label="tradeBot.runReport.approve"
            [disabled]="!!blocked()"
            [tooltip]="blocked() ?? ''"
            (buttonClick)="approve.emit()"
          ></app-button>
        }
      </div>
    </header>
    @if (run().checks.length) {
      <tb-check-chip-row [checks]="run().checks" [compact]="compactChips()"></tb-check-chip-row>
    }
    @if (run().summary) {
      <tb-metric-strip [metrics]="strip()" density="compact"></tb-metric-strip>
    }
  `,
  styles: `
    :host { display: grid; gap: 12px; }
    .head { display: grid; gap: 8px; }
    .head__title { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .head__h { margin: 0; font-size: 18px; font-weight: 650; overflow-wrap: anywhere; }
    .meta { margin: 0; color: var(--app-text-muted); font-size: 13px; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  `,
})
export class RunHeaderComponent {
  private readonly permissions = inject(PermissionService);
  readonly run = input.required<Run>();
  readonly reportBusy = input(false);
  readonly compactChips = input(false);
  readonly hasReview = input(false);
  readonly report = output<void>();
  readonly approve = output<void>();
  readonly openChart = output<void>();
  readonly compareWith = output<void>();

  protected readonly fmtDate = formatDate;
  protected readonly running = computed(() => this.run().status === 'RUNNING' || this.run().status === 'QUEUED');
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly blocked = computed(() => approveBlockedReason(this.run()));
  protected readonly strip = computed(() => toRunMetricStrip(this.run()));
  protected readonly reviewLabel = computed(() => (this.hasReview() ? 'tradeBot.runReport.reviewAgain' : 'tradeBot.runReport.review'));
}

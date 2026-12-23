import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { formatDate } from '@shared/utils/date-time';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import type { Run } from '../../../models/run/run.model';
import { approveBlockedReason, toRunStats } from '../run-report.vm';

@Component({
  selector: 'tb-run-header',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      <h1 class="head__h"><a [routerLink]="routes.setup(run().setupCode)">{{ run().setupCode }}</a> <span class="head__v">v{{ run().version }}</span></h1>
      @if (running()) {
        <tb-verdict-badge [running]="true"></tb-verdict-badge>
      }
      <p class="meta">
        <span class="num">{{ run().runId }}</span> · {{ 'tradeBot.runMode.' + run().mode | translateContent }}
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
      <tb-verdict-box [checks]="run().checks" [pass]="run().pass"></tb-verdict-box>
    }
    @if (run().summary) {
      <app-stat-strip [items]="stats()"></app-stat-strip>
    }
  `,
  styles: `
    :host { display: grid; gap: 12px; min-width: 0; }
    .head { display: grid; gap: 6px; }
    .head__h { margin: 0; font-size: 1.5rem; font-weight: 700; overflow-wrap: anywhere; }
    .head__h a { color: inherit; text-decoration: none; }
    .head__h a:hover { text-decoration: underline; }
    .head__v { margin-inline-start: 0.375rem; color: var(--app-text-muted); font-weight: 500; }
    .meta { margin: 0; color: var(--app-text-muted); font-size: 0.875rem; overflow-wrap: anywhere; }
    .actions { display: flex; align-items: center; gap: 8px; overflow-x: auto; padding-block: 4px; }
    .actions > * { flex: none; }
    @media (min-width: 768px) { .actions { flex-wrap: wrap; overflow-x: visible; } }
  `,
})
export class RunHeaderComponent {
  private readonly permissions = inject(PermissionService);
  readonly run = input.required<Run>();
  readonly reportBusy = input(false);
  readonly hasReview = input(false);
  readonly report = output<void>();
  readonly approve = output<void>();
  readonly openChart = output<void>();
  readonly compareWith = output<void>();

  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly fmtDate = formatDate;
  protected readonly running = computed(() => this.run().status === 'RUNNING' || this.run().status === 'QUEUED');
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly blocked = computed(() => approveBlockedReason(this.run()));
  protected readonly stats = computed(() => toRunStats(this.run()));
  protected readonly reviewLabel = computed(() => (this.hasReview() ? 'tradeBot.runReport.reviewAgain' : 'tradeBot.runReport.review'));
}

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import type { ExperimentDetail } from '../../../models/experiment/experiment.model';
import { budgetPct } from '../../experiments-list/experiments-list.vm';

/** Thẻ Ngân sách: số run đã dùng / giới hạn, backtest và lời gọi của job; kèm chip job, nút Dừng và link nhật ký. */
@Component({
  selector: 'tb-experiment-budget',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 14px 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 8px; min-width: 240px; }
    h3 { margin: 0; font-size: 0.875rem; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; margin: 0; font-size: 0.8125rem; }
    dt { color: var(--app-text-muted); }
    dd { margin: 0; text-align: end; font-variant-numeric: tabular-nums; }
    .job { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .link { color: var(--app-link); text-decoration: underline; font-size: 0.8125rem; }
  `,
  template: `
    <section class="card" [attr.aria-label]="'tradeBot.experiments.budget' | translateContent">
      <h3>{{ 'tradeBot.experiments.budget' | translateContent }}</h3>
      <app-progress-meter [value]="pct()" size="sm" [label]="experiment().budget.used + ' / ' + experiment().budget.maxRuns"></app-progress-meter>
      <dl>
        @if (experiment().runsSummary; as runs) {
          <dt>{{ 'tradeBot.experiments.runsPass' | translateContent }}</dt>
          <dd>{{ runs.pass }} / {{ runs.total }}</dd>
          <dt>{{ 'tradeBot.experiments.running' | translateContent }}</dt>
          <dd>{{ runs.running }} ({{ 'tradeBot.experiments.maxConcurrent' | translateContent }} {{ experiment().budget.maxConcurrent }})</dd>
        }
        @if (job(); as j) {
          <dt>{{ 'tradeBot.experiments.backtests' | translateContent }}</dt>
          <dd>{{ j.usage.backtests }} / {{ j.limits.backtests }}</dd>
          <dt>{{ 'tradeBot.experiments.apiCalls' | translateContent }}</dt>
          <dd>{{ j.usage.apiCalls }} / {{ j.limits.apiCalls }}</dd>
        }
      </dl>
      @if (job(); as j) {
        <div class="job">
          <tb-ai-job-status-chip [job]="j"></tb-ai-job-status-chip>
          @if (active()) {
            <app-button size="sm" variant="destructive-outline" label="tradeBot.aiJob.stop" (buttonClick)="stop.emit(j.id)"></app-button>
          }
          <a class="link" [routerLink]="logLink()">{{ 'tradeBot.experiments.viewAgent' | translateContent }}</a>
        </div>
      }
    </section>
  `,
})
export class ExperimentBudgetComponent {
  readonly experiment = input.required<ExperimentDetail>();
  readonly job = input<AiJob | null>(null);
  readonly stop = output<string>();
  protected readonly pct = computed(() => budgetPct(this.experiment().budget));
  protected readonly active = computed(() => this.job()?.status === 'QUEUED' || this.job()?.status === 'RUNNING');
  protected readonly logLink = computed(() => {
    const j = this.job();
    return j ? TRADE_BOT_ROUTES.aiJob(j.id) : '';
  });
}

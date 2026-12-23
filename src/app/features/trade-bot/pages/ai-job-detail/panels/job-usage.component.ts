import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { AiJob } from '../../../models/ai-job/ai-job.model';

/** Mức dùng của job: lời gọi và backtest so với giới hạn. */
@Component({
  selector: 'tb-job-usage',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { display: grid; gap: 12px; padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); }
    h3 { margin: 0; font-size: 0.9375rem; }
    .row { display: grid; gap: 4px; font-size: 0.875rem; }
    b { font-variant-numeric: tabular-nums; }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.aiJobs.usage' | translateContent }}</h3>
      <div class="row">
        <span>{{ 'tradeBot.aiJobs.calls' | translateContent }}: <b>{{ job().usage.apiCalls }}/{{ job().limits.apiCalls }}</b></span>
        <app-progress-meter [value]="job().usage.apiCalls" [max]="job().limits.apiCalls || 1" [tone]="nearLimit(job().usage.apiCalls, job().limits.apiCalls) ? 'warning' : 'default'"></app-progress-meter>
      </div>
      @if (job().limits.backtests > 0) {
        <div class="row">
          <span>{{ 'tradeBot.aiJobs.backtests' | translateContent }}: <b>{{ job().usage.backtests }}/{{ job().limits.backtests }}</b></span>
          <app-progress-meter [value]="job().usage.backtests" [max]="job().limits.backtests" [tone]="nearLimit(job().usage.backtests, job().limits.backtests) ? 'warning' : 'default'"></app-progress-meter>
        </div>
      }
    </section>
  `,
})
export class JobUsageComponent {
  readonly job = input.required<AiJob>();

  protected nearLimit(used: number, limit: number): boolean {
    return limit > 0 && used / limit >= 0.8;
  }
}

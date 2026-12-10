import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import { TRADE_BOT_ROUTES } from '../../../trade-bot.constants';

/** AI job đang chạy: thanh ngân sách (lời gọi API) và nút Dừng. */
@Component({
  selector: 'tb-ops-running-ai-jobs',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 12px; }
    li { display: grid; gap: 6px; }
    .row { display: flex; gap: 8px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
    .name { font-weight: 600; font-size: 0.875rem; overflow-wrap: anywhere; }
    a { font-size: 0.8125rem; color: var(--app-link); }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.ai.title" [empty]="jobs().length === 0" emptyTitle="tradeBot.operations.ai.empty">
      <ul>
        @for (j of jobs(); track j.id) {
          <li>
            <div class="row">
              <a class="name" [routerLink]="jobLink(j.id)">{{ j.type }} · {{ j.id }}</a>
              @if (canOperate()) {
                <app-button variant="secondary" size="sm" label="tradeBot.operations.ai.stop" (buttonClick)="stop.emit(j.id)"></app-button>
              }
            </div>
            <app-progress-meter [value]="pct(j)" [label]="j.usage.apiCalls + ' / ' + j.limits.apiCalls" tone="default"></app-progress-meter>
          </li>
        }
      </ul>
      <a section-footer [routerLink]="history">{{ 'tradeBot.operations.ai.history' | translateContent }}</a>
    </app-section-panel>
  `,
})
export class OpsRunningAiJobsComponent {
  readonly jobs = input<readonly AiJob[]>([]);
  readonly canOperate = input(false);
  readonly stop = output<string>();
  protected readonly history = TRADE_BOT_ROUTES.aiJobs;
  protected jobLink(id: string): string {
    return TRADE_BOT_ROUTES.aiJob(id);
  }
  protected pct(j: AiJob): number {
    return j.limits.apiCalls > 0 ? Math.min(100, (j.usage.apiCalls / j.limits.apiCalls) * 100) : 0;
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { formatDateTime, formatDuration } from '@shared/utils/date-time';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import { AI_JOB_STATUS_META } from '../../../models/status';
import { interpolate } from '../../../utils/interpolate';
import { jobDurationMs, toTargetVm } from '../../ai-jobs-list/ai-jobs-list.vm';

/** Đầu trang chi tiết job: loại · đối tượng, trạng thái, ngân sách lời gọi/backtest, nút Dừng. */
@Component({
  selector: 'tb-ai-job-header',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './job-header.component.css',
  template: `
    <header class="card">
      <div class="top">
        <div class="ttl">
          <h2 class="h">{{ 'tradeBot.aiJob.type.' + job().type | translateContent }} <span class="tgt">· {{ target() }}</span></h2>
          <p class="meta">
            {{ job().createdBy ?? '—' }} · {{ started() }} · {{ duration() }}
          </p>
        </div>
        <app-badge [label]="meta().labelKey" [variant]="meta().variant"></app-badge>
        @if (canStop() && active()) {
          <app-button variant="destructive-outline" size="sm" icon="pi pi-stop" label="tradeBot.aiJob.stop" [loading]="stopping()" (buttonClick)="stop.emit()"></app-button>
        }
      </div>

      <div class="meters">
        <div class="meter">
          <span class="meter__l">{{ 'tradeBot.aiJobs.calls' | translateContent }} <b>{{ job().usage.apiCalls }}/{{ job().limits.apiCalls }}</b></span>
          <app-progress-meter [value]="job().usage.apiCalls" [max]="job().limits.apiCalls || 1" [tone]="nearLimit(job().usage.apiCalls, job().limits.apiCalls) ? 'warning' : 'default'"></app-progress-meter>
        </div>
        @if (job().limits.backtests > 0) {
          <div class="meter">
            <span class="meter__l">{{ 'tradeBot.aiJobs.backtests' | translateContent }} <b>{{ job().usage.backtests }}/{{ job().limits.backtests }}</b></span>
            <app-progress-meter [value]="job().usage.backtests" [max]="job().limits.backtests" [tone]="nearLimit(job().usage.backtests, job().limits.backtests) ? 'warning' : 'default'"></app-progress-meter>
          </div>
        }
      </div>

      @if (job().note) {
        <p class="note">{{ job().note }}</p>
      }
      @if (job().errorMessage) {
        <p class="err" role="alert">{{ job().errorMessage }}</p>
      }
    </header>
  `,
})
export class JobHeaderComponent {
  private readonly i18n = inject(I18nService);

  readonly job = input.required<AiJob>();
  readonly canStop = input(false);
  readonly stopping = input(false);
  readonly now = input(Date.now());
  readonly stop = output<void>();

  protected readonly meta = computed(() => AI_JOB_STATUS_META[this.job().status]);
  protected readonly active = computed(() => this.job().status === 'QUEUED' || this.job().status === 'RUNNING');
  protected readonly started = computed(() => formatDateTime(this.job().startedAt));
  protected readonly duration = computed(() => formatDuration(jobDurationMs(this.job(), this.now())));
  protected readonly target = computed(() => {
    const t = toTargetVm(this.job());
    return t.key ? interpolate(this.i18n.t(t.key), t.params) : t.text;
  });

  protected nearLimit(used: number, limit: number): boolean {
    return limit > 0 && used / limit >= 0.8;
  }
}

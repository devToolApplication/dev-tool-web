import { Router } from '@angular/router';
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
          <div class="name">
            <h1 class="h">{{ 'tradeBot.aiJob.type.' + job().type | translateContent }}</h1>
            <app-badge [label]="meta().labelKey" [variant]="meta().variant"></app-badge>
          </div>
          <p class="meta"><span class="tgt">{{ target() }}</span> · {{ started() }} · {{ duration() }} · {{ job().createdBy ?? '—' }}</p>
        </div>
        @if (reportLink(); as l) {
          <app-button variant="secondary" label="tradeBot.aiJobs.openReport" (buttonClick)="openReport(l)"></app-button>
        }
        @if (canStop() && active()) {
          <app-button variant="destructive-outline" icon="pi pi-stop" label="tradeBot.aiJob.stop" [loading]="stopping()" (buttonClick)="stop.emit()"></app-button>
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
  private readonly router = inject(Router);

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

  protected readonly reportLink = computed(() => (this.job().type === 'REVIEW_RUN' ? toTargetVm(this.job()).link : null));

  protected openReport(link: string): void {
    void this.router.navigateByUrl(link);
  }
}

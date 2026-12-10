import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { AI_JOB_PERMISSION, targetKey } from '../../models/ai-job/ai-job-target';
import type { AiJobTarget } from '../../models/ai-job/ai-job-target';
import { AI_JOB_ACTIVE } from '../../models/status';
import type { AiJobType } from '../../models/status';

/** Khung (không phải lá): nút chạy/dừng job AI nối với `AiJobsStore`, quyền và hộp xác nhận. */
@Component({
  selector: 'tb-ai-job-button',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape()' },
  template: `
    @if (activeJob(); as job) {
      <span class="wrap">
        <tb-ai-job-status-chip [job]="job" (open)="popover.set(!popover())"></tb-ai-job-status-chip>
        @if (showStopInline() && canRun()) {
          <app-button size="sm" variant="destructive-outline" label="tradeBot.aiJob.stop" (buttonClick)="confirmStop()"></app-button>
        }
        @if (popover()) {
          <span class="wrap__pop">
            <tb-ai-job-popover [job]="job" [canStop]="canRun()" (stop)="confirmStop()" (viewLog)="popover.set(false)"></tb-ai-job-popover>
          </span>
        }
      </span>
    } @else if (canRun()) {
      <app-button
        variant="ai"
        size="sm"
        [label]="buttonLabel()"
        [loading]="starting()"
        (buttonClick)="start()"
      ></app-button>
    }
  `,
  styles: `
    .wrap { position: relative; display: inline-flex; align-items: center; gap: 8px; }
    .wrap__pop { position: absolute; top: calc(100% + 6px); left: 0; z-index: 20; }
  `,
})
export class AiJobButtonComponent {
  private readonly store = inject(AiJobsStore);
  private readonly permissions = inject(PermissionService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly i18n = inject(I18nService);

  readonly type = input.required<AiJobType>();
  readonly target = input.required<AiJobTarget>();
  readonly labelKey = input('tradeBot.aiJob.button.default');
  readonly count = input<number | null>(null);
  readonly showStopInline = input(false);
  readonly note = input<string | null>(null);

  private readonly key = computed(() => targetKey(this.type(), this.target()));
  private readonly job = computed(() => this.store.jobFor(this.key())());
  protected readonly activeJob = computed(() => {
    const j = this.job();
    return j && AI_JOB_ACTIVE.includes(j.status) ? j : null;
  });
  /** Popover đóng lại mỗi khi job bắt đầu hoặc kết thúc. */
  protected readonly popover = linkedSignal<boolean, boolean>({ source: computed(() => this.activeJob() !== null), computation: () => false });
  protected readonly starting = computed(() => this.store.isStarting(this.key())());
  protected readonly canRun = computed(() => this.permissions.has(AI_JOB_PERMISSION[this.type()]));
  protected readonly buttonLabel = computed(() => `✦ ${this.i18n.t(this.labelKey())}${this.count() ? ` (${this.count()})` : ''}`);

  protected onEscape(): void {
    this.popover.set(false);
  }

  protected start(): void {
    this.store.startJob(this.type(), this.target(), this.note());
  }

  protected async confirmStop(): Promise<void> {
    const job = this.activeJob();
    if (!job) return;
    const ok = await this.confirm.confirm({
      title: 'tradeBot.aiJob.stopConfirm.title',
      message: 'tradeBot.aiJob.stopConfirm.message',
      confirmText: 'tradeBot.aiJob.stop',
      variant: 'danger',
    });
    if (ok) this.store.stopJob(job.id);
  }
}

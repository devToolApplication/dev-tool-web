import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { targetKey } from '../../models/ai-job/ai-job-target';
import { AI_JOB_ACTIVE } from '../../models/status';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import type { AiDraftRequest } from './ai-draft-dialog/ai-draft-dialog.component';

/** Khung: nối hộp thoại soạn bản nháp với hàng đợi job AI; xong thì phát mã bản nháp. */
@Component({
  selector: 'tb-ai-draft',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <tb-ai-draft-dialog [visible]="visible()" [kind]="kind()" [baseRef]="baseRef()" [running]="running()" [resetToken]="resetToken()" (cancel)="onCancel()" (submitted)="onSubmitted($event)"></tb-ai-draft-dialog>
  `,
})
export class AiDraftComponent {
  private readonly jobs = inject(AiJobsStore);

  readonly visible = input(false);
  readonly kind = input<'RULE' | 'SETUP'>('RULE');
  readonly baseRef = input<string | null>(null);
  readonly cancel = output<void>();
  /** Mã bản nháp AI vừa soạn xong (ref của kết quả đầu tiên). */
  readonly created = output<string>();

  protected readonly resetToken = signal(0);
  private readonly waitingKey = signal<string | null>(null);
  protected readonly running = computed(() => {
    const key = this.waitingKey();
    if (key === null) return false;
    const j = this.jobs.jobFor(key)();
    return this.jobs.isStarting(key)() || (j !== null && AI_JOB_ACTIVE.includes(j.status));
  });

  constructor() {
    this.jobs.finished$.pipe(takeUntilDestroyed()).subscribe((job) => {
      if (job.type !== 'DRAFT_RULE' || job.targetKey !== this.waitingKey() || job.status !== 'SUCCEEDED') return;
      const ref = job.resultLinks[0]?.ref;
      this.waitingKey.set(null);
      if (!ref) return;
      this.resetToken.update((n) => n + 1);
      this.created.emit(ref);
    });
  }

  protected onSubmitted(req: AiDraftRequest): void {
    this.waitingKey.set(targetKey('DRAFT_RULE', { ...req }));
    this.jobs.startJob('DRAFT_RULE', { ...req });
  }

  protected onCancel(): void {
    this.waitingKey.set(null);
    this.cancel.emit();
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { targetKey } from '../../models/ai-job/ai-job-target';
import { AI_JOB_ACTIVE } from '../../models/status';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import type { ExploreIdeaRequest } from './explore-idea-dialog/explore-idea-dialog.component';

/** Khung: nối hộp thoại khám phá ý tưởng với hàng đợi job AI; xong thì phát mã phiên thử nghiệm. */
@Component({
  selector: 'tb-explore-idea',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <tb-explore-idea-dialog [visible]="visible()" [running]="running()" [resetToken]="resetToken()" (cancel)="onCancel()" (submitted)="onSubmitted($event)"></tb-explore-idea-dialog>
  `,
})
export class ExploreIdeaComponent {
  private readonly jobs = inject(AiJobsStore);

  readonly visible = input(false);
  readonly cancel = output<void>();
  /** Mã phiên thử nghiệm vừa tạo (ref của kết quả đầu tiên). */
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
      if (job.type !== 'EXPLORE_IDEA' || job.targetKey !== this.waitingKey() || job.status !== 'SUCCEEDED') return;
      const ref = job.resultLinks[0]?.ref;
      this.waitingKey.set(null);
      if (!ref) return;
      this.resetToken.update((n) => n + 1);
      this.created.emit(ref);
    });
  }

  protected onSubmitted(req: ExploreIdeaRequest): void {
    this.waitingKey.set(targetKey('EXPLORE_IDEA', { ...req }));
    this.jobs.startJob('EXPLORE_IDEA', { ...req });
  }

  protected onCancel(): void {
    this.waitingKey.set(null);
    this.cancel.emit();
  }
}

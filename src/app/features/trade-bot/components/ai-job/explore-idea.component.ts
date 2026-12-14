import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InstrumentsApiService } from '../../api/instruments-api.service';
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
    <tb-explore-idea-dialog [visible]="visible()" [running]="running()" [resetToken]="resetToken()" [symbolOptions]="symbols()" [symbolsLoading]="symbolsLoading()" [symbolsError]="symbolsError()" (cancel)="onCancel()" (submitted)="onSubmitted($event)"></tb-explore-idea-dialog>
  `,
})
export class ExploreIdeaComponent {
  private readonly jobs = inject(AiJobsStore);
  private readonly instruments = inject(InstrumentsApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly visible = input(false);
  readonly cancel = output<void>();
  /** Mã phiên thử nghiệm vừa tạo (ref của kết quả đầu tiên). */
  readonly created = output<string>();

  protected readonly resetToken = signal(0);
  protected readonly symbols = signal<string[]>([]);
  protected readonly symbolsLoading = signal(false);
  protected readonly symbolsError = signal<string | null>(null);
  private readonly waitingKey = signal<string | null>(null);
  protected readonly running = computed(() => {
    const key = this.waitingKey();
    if (key === null) return false;
    const j = this.jobs.jobFor(key)();
    return this.jobs.isStarting(key)() || (j !== null && AI_JOB_ACTIVE.includes(j.status));
  });

  constructor() {
    effect(() => {
      if (this.visible()) untracked(() => this.loadSymbols());
    });
    this.jobs.finished$.pipe(takeUntilDestroyed()).subscribe((job) => {
      if (job.type !== 'EXPLORE_IDEA' || job.targetKey !== this.waitingKey() || job.status !== 'SUCCEEDED') return;
      const ref = job.resultLinks[0]?.ref;
      this.waitingKey.set(null);
      if (!ref) return;
      this.resetToken.update((n) => n + 1);
      this.created.emit(ref);
    });
  }

  /** Nạp mã các coin hiện có mỗi lần mở hộp thoại; lỗi thì báo lỗi, không giả danh sách. */
  private loadSymbols(): void {
    this.symbolsLoading.set(true);
    this.symbolsError.set(null);
    this.instruments.listSymbols().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (list) => {
        this.symbols.set(list);
        this.symbolsLoading.set(false);
      },
      error: () => {
        this.symbols.set([]);
        this.symbolsError.set('tradeBot.exploreIdea.symbolsLoadFailed');
        this.symbolsLoading.set(false);
      },
    });
  }

  protected onSubmitted(req: ExploreIdeaRequest): void {
    this.waitingKey.set(targetKey('EXPLORE_IDEA', req));
    this.jobs.startJob('EXPLORE_IDEA', req);
  }

  protected onCancel(): void {
    this.waitingKey.set(null);
    this.cancel.emit();
  }
}

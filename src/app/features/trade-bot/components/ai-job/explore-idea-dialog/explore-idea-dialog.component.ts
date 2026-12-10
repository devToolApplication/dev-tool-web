import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { targetKey } from '../../../models/ai-job/ai-job-target';
import { EXPERIMENT_BUDGET_DEFAULT } from '../../../models/experiment/experiment.model';
import { AI_JOB_ACTIVE } from '../../../models/status';
import { validateBudget } from '../../../pages/experiments-list/experiments-list.vm';
import { AiJobsStore } from '../../../stores/ai-jobs.store';

/** Tạo phiên thử nghiệm từ ý tưởng bằng lời: ngân sách 1–200, universe và khung thời gian tuỳ chọn. */
@Component({
  selector: 'tb-explore-idea-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .dlg { display: grid; gap: 12px; }
    .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
    .row { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
    @media (min-width: 560px) { .row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `,
  template: `
    <app-dialog [visible]="visible()" header="tradeBot.exploreIdea.title" width="600px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        <p class="hint">{{ 'tradeBot.exploreIdea.hint' | translateContent }}</p>
        <app-input-area label="tradeBot.exploreIdea.idea" [rows]="4" [maxRows]="8" [value]="idea()" (valueChange)="idea.set($event ?? '')"></app-input-area>
        <app-input-number
          label="tradeBot.exploreIdea.budget"
          [min]="1"
          [max]="200"
          [value]="budget()"
          [invalid]="!!budgetError() && touched()"
          [errorMessage]="touched() && budgetError() ? (budgetError()! | translateContent) : undefined"
          helpText="tradeBot.exploreIdea.budgetHelp"
          (valueChange)="budget.set($event); touched.set(true)"
        ></app-input-number>
        <div class="row">
          <app-input-text label="tradeBot.exploreIdea.universe" placeholder="tradeBot.exploreIdea.universePlaceholder" [value]="universe()" (valueChange)="universe.set($event ?? '')"></app-input-text>
          <app-input-text label="tradeBot.exploreIdea.timeframe" placeholder="tradeBot.exploreIdea.timeframePlaceholder" [value]="timeframe()" (valueChange)="timeframe.set($event ?? '')"></app-input-text>
        </div>
        @if (running()) {
          <app-alert variant="info" message="tradeBot.exploreIdea.running"></app-alert>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.exploreIdea.start" icon="pi pi-sparkles" [disabled]="!canStart()" [loading]="running()" (buttonClick)="start()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class ExploreIdeaDialogComponent {
  private readonly jobs = inject(AiJobsStore);

  readonly visible = input(false);
  readonly cancel = output<void>();
  /** Mã phiên thử nghiệm vừa tạo (ref của kết quả đầu tiên). */
  readonly created = output<string>();

  protected readonly idea = signal('');
  protected readonly budget = signal<number | null>(EXPERIMENT_BUDGET_DEFAULT);
  protected readonly universe = signal('');
  protected readonly timeframe = signal('');
  protected readonly touched = signal(false);
  protected readonly budgetError = computed(() => validateBudget(this.budget()));
  private readonly target = computed(() => ({
    idea: this.idea().trim(),
    budget: this.budget(),
    universe: this.list(this.universe()),
    timeframes: this.list(this.timeframe()),
  }));
  protected readonly key = computed(() => targetKey('EXPLORE_IDEA', this.target()));
  private readonly job = computed(() => this.jobs.jobFor(this.key())());
  private readonly jobActive = computed(() => {
    const j = this.job();
    return j !== null && AI_JOB_ACTIVE.includes(j.status);
  });
  protected readonly running = computed(() => this.jobs.isStarting(this.key())() || this.jobActive());
  protected readonly canStart = computed(() => this.idea().trim().length > 0 && this.budgetError() === null && !this.running());
  private waitingKey: string | null = null;

  constructor() {
    this.jobs.finished$.pipe(takeUntilDestroyed()).subscribe((job) => {
      if (job.type !== 'EXPLORE_IDEA' || job.targetKey !== this.waitingKey || job.status !== 'SUCCEEDED') return;
      const ref = job.resultLinks[0]?.ref;
      this.waitingKey = null;
      if (ref) {
        this.idea.set('');
        this.created.emit(ref);
      }
    });
    effect(() => {
      if (!this.visible()) this.waitingKey = null;
    });
  }

  protected start(): void {
    this.touched.set(true);
    if (!this.canStart()) return;
    this.waitingKey = this.key();
    this.jobs.startJob('EXPLORE_IDEA', this.target());
  }

  private list(text: string): string[] {
    return text.split(',').map((x) => x.trim()).filter(Boolean);
  }
}

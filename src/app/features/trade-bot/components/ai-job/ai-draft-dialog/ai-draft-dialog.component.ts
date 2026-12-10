import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AiJobsStore } from '../../../stores/ai-jobs.store';
import { targetKey } from '../../../models/ai-job/ai-job-target';
import { AI_JOB_ACTIVE } from '../../../models/status';

export const AI_DRAFT_MIN_CHARS = 20;

/** AI soạn rule hoặc setup từ mô tả bằng lời; xong thì báo mã bản nháp để mở trình sửa. */
@Component({
  selector: 'tb-ai-draft-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .dlg { display: grid; gap: 12px; }
    .dlg__actions { display: flex; justify-content: flex-end; gap: 8px; }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--app-text-muted); }
    .count { margin: 0; font-size: 0.75rem; color: var(--app-text-muted); text-align: end; }
  `,
  template: `
    <app-dialog [visible]="visible()" [header]="kind() === 'RULE' ? 'tradeBot.aiDraft.titleRule' : 'tradeBot.aiDraft.titleSetup'" width="560px" (visibleChange)="!$event && cancel.emit()">
      <div class="dlg">
        <p class="hint">{{ 'tradeBot.aiDraft.hint' | translateContent }}</p>
        <app-input-area label="tradeBot.aiDraft.description" [rows]="5" [maxRows]="10" [value]="description()" (valueChange)="description.set($event ?? '')"></app-input-area>
        <p class="count">{{ trimmed().length }} / {{ min }}</p>
        @if (running()) {
          <app-alert variant="info" message="tradeBot.aiDraft.running"></app-alert>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.aiDraft.start" icon="pi pi-sparkles" [disabled]="!canStart()" [loading]="running()" (buttonClick)="start()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class AiDraftDialogComponent {
  private readonly jobs = inject(AiJobsStore);

  readonly visible = input(false);
  readonly kind = input<'RULE' | 'SETUP'>('RULE');
  readonly baseRef = input<string | null>(null);
  readonly cancel = output<void>();
  /** Mã bản nháp AI vừa soạn xong (ref của kết quả đầu tiên). */
  readonly created = output<string>();

  protected readonly min = AI_DRAFT_MIN_CHARS;
  protected readonly description = signal('');
  protected readonly trimmed = computed(() => this.description().trim());
  private readonly target = computed(() => ({ kind: this.kind(), description: this.trimmed(), baseRef: this.baseRef() }));
  protected readonly key = computed(() => targetKey('DRAFT_RULE', this.target()));
  private readonly starting = computed(() => this.jobs.isStarting(this.key())());
  private readonly job = computed(() => this.jobs.jobFor(this.key())());
  private readonly jobActive = computed(() => {
    const j = this.job();
    return j !== null && AI_JOB_ACTIVE.includes(j.status);
  });
  protected readonly running = computed(() => this.starting() || this.jobActive());
  protected readonly canStart = computed(() => this.trimmed().length >= AI_DRAFT_MIN_CHARS && !this.running());
  private waitingKey: string | null = null;

  constructor() {
    this.jobs.finished$.pipe(takeUntilDestroyed()).subscribe((job) => {
      if (job.type !== 'DRAFT_RULE' || job.targetKey !== this.waitingKey || job.status !== 'SUCCEEDED') return;
      const ref = job.resultLinks[0]?.ref;
      this.waitingKey = null;
      if (ref) {
        this.description.set('');
        this.created.emit(ref);
      }
    });
    effect(() => {
      if (!this.visible()) this.waitingKey = null;
    });
  }

  protected start(): void {
    if (!this.canStart()) return;
    this.waitingKey = this.key();
    this.jobs.startJob('DRAFT_RULE', this.target());
  }
}

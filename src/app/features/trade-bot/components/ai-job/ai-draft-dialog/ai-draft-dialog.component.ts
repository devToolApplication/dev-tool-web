import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';

export const AI_DRAFT_MIN_CHARS = 20;

/** Nội dung gửi AI soạn bản nháp. */
export interface AiDraftRequest {
  readonly kind: 'RULE' | 'SETUP';
  readonly description: string;
  readonly baseRef: string | null;
}

/** Hộp thoại thuần: nhập mô tả bằng lời cho AI soạn rule/setup; việc chạy job do khung `tb-ai-draft` làm. */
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
          <app-button label="tradeBot.aiDraft.start" icon="pi pi-sparkles" [disabled]="!canStart()" [loading]="running()" (buttonClick)="onStart()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class AiDraftDialogComponent {
  readonly visible = input(false);
  readonly kind = input<'RULE' | 'SETUP'>('RULE');
  readonly baseRef = input<string | null>(null);
  /** Job đang chạy cho yêu cầu vừa gửi. */
  readonly running = input(false);
  /** Đổi giá trị thì xoá mô tả đã nhập (sau khi AI soạn xong). */
  readonly resetToken = input(0);
  readonly cancel = output<void>();
  readonly submitted = output<AiDraftRequest>();

  protected readonly min = AI_DRAFT_MIN_CHARS;
  protected readonly description = linkedSignal<number, string>({ source: this.resetToken, computation: () => '' });
  protected readonly trimmed = computed(() => this.description().trim());
  protected readonly canStart = computed(() => this.trimmed().length >= AI_DRAFT_MIN_CHARS && !this.running());

  protected onStart(): void {
    if (!this.canStart()) return;
    this.submitted.emit({ kind: this.kind(), description: this.trimmed(), baseRef: this.baseRef() });
  }
}

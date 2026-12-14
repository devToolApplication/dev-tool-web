import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { CHART_TFS } from '../../../models/chart/chart.model';
import { EXPERIMENT_BUDGET_DEFAULT } from '../../../models/experiment/experiment.model';
import { validateBudget } from '../../../pages/experiments-list/experiments-list.vm';

/** Nội dung gửi AI khám phá ý tưởng. */
export interface ExploreIdeaRequest {
  readonly idea: string;
  readonly budget: number | null;
  readonly universe: string[];
  readonly timeframes: string[];
}

/** Hộp thoại thuần: ý tưởng bằng lời, ngân sách 1–200, coin và khung thời gian chọn từ danh sách (để trống là tất cả); việc chạy job do khung `tb-explore-idea` làm. */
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
          <app-select-multi
            label="tradeBot.exploreIdea.universe"
            placeholder="tradeBot.exploreIdea.allPlaceholder"
            [options]="symbolSelectOptions()"
            [loading]="symbolsLoading()"
            [enableFilter]="true"
            [value]="universe()"
            (valueChange)="universe.set(toList($event))"
          ></app-select-multi>
          <app-select-multi
            label="tradeBot.exploreIdea.timeframe"
            placeholder="tradeBot.exploreIdea.allPlaceholder"
            [options]="timeframeOptions"
            [value]="timeframe()"
            (valueChange)="timeframe.set(toList($event))"
          ></app-select-multi>
        </div>
        @if (symbolsError(); as symErr) {
          <app-alert variant="danger" [message]="symErr"></app-alert>
        }
        @if (running()) {
          <app-alert variant="info" message="tradeBot.exploreIdea.running"></app-alert>
        }
        <div class="dlg__actions">
          <app-button variant="secondary" label="tradeBot.common.cancel" (buttonClick)="cancel.emit()"></app-button>
          <app-button label="tradeBot.exploreIdea.start" icon="pi pi-sparkles" [disabled]="!canStart()" [loading]="running()" (buttonClick)="onStart()"></app-button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class ExploreIdeaDialogComponent {
  readonly visible = input(false);
  /** Job đang chạy cho yêu cầu vừa gửi. */
  readonly running = input(false);
  /** Đổi giá trị thì xoá ý tưởng đã nhập (sau khi phiên được tạo). */
  readonly resetToken = input(0);
  /** Mã coin đang có trong hệ thống để chọn làm universe. */
  readonly symbolOptions = input<readonly string[]>([]);
  readonly symbolsLoading = input(false);
  /** Lỗi tải danh sách coin (key i18n): hiện cảnh báo, không giả danh sách. */
  readonly symbolsError = input<string | null>(null);
  readonly cancel = output<void>();
  readonly submitted = output<ExploreIdeaRequest>();

  protected readonly idea = linkedSignal<number, string>({ source: this.resetToken, computation: () => '' });
  protected readonly budget = signal<number | null>(EXPERIMENT_BUDGET_DEFAULT);
  protected readonly universe = signal<string[]>([]);
  protected readonly timeframe = signal<string[]>([]);
  protected readonly timeframeOptions: SelectOption[] = CHART_TFS.map((tf) => ({ label: tf, value: tf }));
  protected readonly symbolSelectOptions = computed<SelectOption[]>(() => this.symbolOptions().map((sym) => ({ label: sym, value: sym })));
  protected readonly touched = signal(false);
  protected readonly budgetError = computed(() => validateBudget(this.budget()));
  protected readonly canStart = computed(() => this.idea().trim().length > 0 && this.budgetError() === null && !this.running());

  protected onStart(): void {
    this.touched.set(true);
    if (!this.canStart()) return;
    this.submitted.emit({ idea: this.idea().trim(), budget: this.budget(), universe: this.universe(), timeframes: this.timeframe() });
  }

  protected toList(value: Array<string | number> | null): string[] {
    return (value ?? []).map(String);
  }
}

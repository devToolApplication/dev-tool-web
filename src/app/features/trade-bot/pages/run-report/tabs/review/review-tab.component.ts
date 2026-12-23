import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Review } from '../../../../models/review/review.model';
import type { EvidenceTarget } from '../../../../utils/evidence-navigation';
import { reviewKeyAction } from '../../../../utils/review-keyboard';
import { countChanges, toReviewSectionsVm } from './review-tab.vm';

@Component({
  selector: 'tb-review-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    @if (loading() && !review()) {
      <app-skeleton-card></app-skeleton-card>
    } @else if (error()) {
      <app-error-state [message]="error()!" retryLabel="retry" (retry)="retry.emit()"></app-error-state>
    } @else if (review(); as r) {
      <div class="bar">
        <tb-review-version-select [reviews]="reviews()" [selected]="r.version" (versionChange)="versionChange.emit($event)"></tb-review-version-select>
      </div>
      @if (r.triggeredByThreadIds.length > 0) {
        <tb-review-update-banner [counts]="counts()" (viewTriggers)="viewTriggers.emit()"></tb-review-update-banner>
      }
      <section class="summary" aria-labelledby="tb-review-summary">
        <h3 id="tb-review-summary" class="h">{{ 'tradeBot.review.summary' | translateContent }}</h3>
        <tb-md-text [source]="r.summary"></tb-md-text>
      </section>
      <tb-review-shortcuts-hint></tb-review-shortcuts-hint>
      @for (s of sections(); track s.key) {
        @if (s.items.length) {
          <section class="sec" [attr.aria-labelledby]="'tb-review-' + s.key">
            <h3 class="h" [id]="'tb-review-' + s.key">{{ s.titleKey | translateContent }}</h3>
            <div class="list">
              @for (item of s.items; track item.id) {
                <tb-review-item
                  [item]="item"
                  [runId]="runId()"
                  [selected]="item.id === selectedItemId()"
                  [threadCount]="threadCounts()[item.id] ?? 0"
                  (select)="itemSelect.emit(item.id)"
                  (comment)="comment.emit(item.id)"
                  (navigate)="navigate.emit($event)"
                ></tb-review-item>
              }
            </div>
          </section>
        }
      }
    } @else {
      <app-empty-state title="tradeBot.review.empty.title" [description]="canReview() ? 'tradeBot.review.empty.description' : 'tradeBot.review.empty.notDone'"></app-empty-state>
      @if (canReview()) {
        <div class="cta">
          <tb-ai-job-button type="REVIEW_RUN" [target]="{ runId: runId() }" labelKey="tradeBot.runReport.review" [showStopInline]="true"></tb-ai-job-button>
        </div>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 14px; min-width: 0; }
    .bar { max-width: 420px; }
    .h { margin: 0 0 8px; font-size: 14px; font-weight: 600; }
    .summary { padding: 14px; border: 1px solid var(--app-border); border-radius: 10px; background: var(--app-surface); }
    .list { display: grid; gap: 8px; }
    .cta { display: flex; justify-content: center; }
  `,
})
export class ReviewTabComponent {
  readonly reviews = input<readonly Review[]>([]);
  readonly review = input<Review | null>(null);
  readonly runId = input.required<string>();
  /** Chỉ run đã chạy xong mới review được. */
  readonly canReview = input(true);
  readonly selectedItemId = input<string | null>(null);
  /** Số luồng thảo luận theo từng ý. */
  readonly threadCounts = input<Readonly<Record<string, number | undefined>>>({});
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly versionChange = output<number>();
  readonly itemSelect = output<string>();
  readonly comment = output<string>();
  readonly navigate = output<EvidenceTarget>();
  readonly viewTriggers = output<void>();
  readonly next = output<void>();
  readonly prev = output<void>();
  readonly clear = output<void>();
  readonly retry = output<void>();

  protected readonly sections = computed(() => {
    const r = this.review();
    return r ? toReviewSectionsVm(r) : [];
  });
  protected readonly counts = computed(() => {
    const r = this.review();
    return r ? countChanges(r) : { added: 0, edited: 0, unchanged: 0 };
  });

  protected onKey(e: KeyboardEvent): void {
    if (!this.review()) return;
    switch (reviewKeyAction(e)) {
      case 'next':
        this.next.emit();
        break;
      case 'prev':
        this.prev.emit();
        break;
      case 'comment': {
        const id = this.selectedItemId();
        if (id) this.comment.emit(id);
        break;
      }
      case 'clear':
        this.clear.emit();
        break;
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { chapterRange, isBatchActive, type BatchRow } from '../../../../models/batch.model';

/** Một lần soát ngữ cảnh: đang soát, đã xong, hoặc hỏng. */
@Component({
  selector: 'nt-review-progress',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './review-progress.component.html',
  styleUrl: './review-progress.component.css',
})
export class ReviewProgressComponent {
  private readonly i18n = inject(I18nService);

  readonly batch = input.required<BatchRow>();
  readonly canExecute = input(false);

  readonly stopped = output<string>();
  readonly hidden = output<string>();
  readonly again = output<readonly string[]>();
  readonly view = output<void>();

  protected readonly state = computed(() => {
    const batch = this.batch();
    if (isBatchActive(batch)) return 'ACTIVE';
    if (batch.counts.NEEDS_LOOK) return 'LOOK';
    return batch.counts.CANCELLED ? 'STOPPED' : 'DONE';
  });

  private t(key: string): string {
    return this.i18n.t(`novelTranslate.review.${key}`);
  }

  protected readonly text = computed(() => {
    const batch = this.batch();
    const review = batch.review;
    const range = chapterRange(review?.positions ?? []);
    const part = `${review?.part ?? 1}/${review?.parts ?? 1}`;
    const reason = batch.needsLook[0]?.reason ?? 'TECHNICAL';
    switch (this.state()) {
      case 'ACTIVE':
        return {
          title: `${this.t('running')} ${range}`,
          detail:
            `${this.t('oneRun')} ${batch.total} ${this.i18n.t('novelTranslate.batch.chapterUnit')} · ` +
            (batch.counts.RUNNING ? `${this.t('reading')} ${part}` : this.t('waiting')),
          note: `${this.t('shownAfter')} ${review?.parts ?? 1} ${this.t('parts')}.`,
        };
      case 'LOOK':
        return {
          title: `${this.t('failed')} ${range} ${this.t('notDone')}`,
          detail:
            reason === 'TECHNICAL' || reason === 'TIMEOUT'
              ? `${this.t('part')} ${part} ${this.t('failedTwice')}`
              : `${this.i18n.t(`novelTranslate.batch.reason.${reason}`)} · ${this.t('nothingSaved')}`,
          note: '',
        };
      case 'STOPPED':
        return { title: `${this.t('stopped')} ${range}`, detail: this.t('nothingSaved'), note: '' };
      default:
        return {
          title: `${this.t('done')} ${range}`,
          detail: review?.pending ? `${review.pending} ${this.t('pending')}` : this.t('nothing'),
          note: '',
        };
    }
  });

  protected readonly bar = computed(() => {
    const { part, parts } = this.batch().review ?? { part: 1, parts: 1 };
    return { done: ((part - 1) / Math.max(1, parts)) * 100, running: 100 / Math.max(1, parts) };
  });

  protected readonly viewLabel = computed(
    () => `${this.t('view')} ${this.batch().review?.pending ?? 0} ${this.t('proposals')}`,
  );
}

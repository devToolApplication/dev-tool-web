import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { isBatchActive, type BatchRow } from '../../../../models/batch.model';
import { formatWaitingTime } from '../../novel-detail.vm';

const MEMORY_STEPS = ['CONTEXT', 'SUMMARY', 'RELATIONS', 'EVENTS'];
const JUDGE_STEPS = ['MEANING', 'STYLE'];

/** Tiến độ một loạt dịch: số đếm, chương đang chạy và chương cần xem. */
@Component({
  selector: 'nt-batch-progress',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './batch-progress.component.html',
  styleUrl: './batch-progress.component.css',
})
export class BatchProgressComponent {
  readonly batch = input.required<BatchRow>();
  readonly canExecute = input(false);

  readonly stopped = output<string>();
  readonly hidden = output<string>();
  readonly view = output<number>();

  protected readonly active = computed(() => isBatchActive(this.batch()));
  protected readonly waitingTime = computed(() =>
    formatWaitingTime(this.batch().running?.waiting?.until ?? null),
  );
  protected readonly step = computed(() => {
    const step = this.batch().running?.step;
    if (!step) return 'TRANSLATE';
    if (JUDGE_STEPS.includes(step)) return 'QA';
    if (step === 'TERMS') return 'TERMS';
    return MEMORY_STEPS.includes(step) ? 'MEMORY' : step;
  });
  protected readonly parts = computed(() => {
    const { counts, total } = this.batch();
    const share = (n: number) => (total ? (n / total) * 100 : 0);
    return {
      done: share(counts.DONE),
      look: share(counts.NEEDS_LOOK),
      running: share(counts.RUNNING),
    };
  });
}

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatDateTime } from '@shared/utils/date-time';
import type { PublicationView, PublishNotice, StopReason } from '../../models/publication.model';

const STOP_LABELS: Record<StopReason, string> = {
  NOT_APPROVED: 'novelTranslate.publish.stop.NOT_APPROVED',
  MISSING: 'novelTranslate.publish.stop.MISSING',
  EMPTY: 'novelTranslate.publish.stop.EMPTY',
};

/** Truyện đang thế nào trên web đọc, kết quả thao tác vừa làm và hai nút Đăng, Gỡ. */
@Component({
  selector: 'nt-publication-status',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publication-status.component.html',
  styleUrl: './publication-status.component.css',
})
export class PublicationStatusComponent {
  readonly view = input.required<PublicationView>();
  readonly notice = input<PublishNotice | null>(null);
  readonly canWrite = input(false);
  readonly busy = input(false);
  readonly publish = output<void>();
  readonly unpublish = output<void>();

  protected readonly updatedAt = computed(() => {
    const iso = this.view().published?.updatedAt;
    return iso ? formatDateTime(iso) : null;
  });
  protected readonly result = computed(() => {
    const notice = this.notice();
    return notice?.kind === 'published' ? notice.result : null;
  });
  protected readonly stop = computed(() => {
    const stopped = this.result()?.stopped;
    return stopped ? { number: stopped.number, label: STOP_LABELS[stopped.reason] } : null;
  });
}

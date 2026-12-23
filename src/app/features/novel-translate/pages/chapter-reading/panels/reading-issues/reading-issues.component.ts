import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type { ChapterReading } from '../../../../models/reading.model';
import {
  SEVERITY_FILTERS,
  SeverityFilter,
  hasTranslation,
  issueCount,
  markedSegments,
  orphanNotes,
  visibleIssues,
} from '../../chapter-reading.vm';

@Component({
  selector: 'nt-reading-issues',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-issues.component.html',
  styleUrl: './reading-issues.component.css',
})
export class ReadingIssuesComponent {
  readonly reading = input.required<ChapterReading>();
  readonly novelId = input.required<string>();
  readonly chapterId = input.required<string>();
  readonly active = input<string | null>(null);
  readonly open = input(false);
  readonly canExecute = input(false);
  /** Đoạn đang bôi chữ, để ghi chú trích đúng. */
  readonly selection = input<{ segmentId: string; quote: string } | null>(null);

  readonly segmentSelect = output<string>();
  readonly closed = output<void>();
  readonly changed = output<void>();

  protected readonly severity = signal<SeverityFilter>('ALL');
  protected readonly filters = SEVERITY_FILTERS.map((value) => ({
    value,
    label: `novelTranslate.reading.filterBy.${value}`,
  }));
  protected readonly issueCount = issueCount;
  protected readonly orphanNotes = orphanNotes;
  protected readonly hasTranslation = hasTranslation;

  /** Lọc sau khi đánh số, để số bên lề và trong danh sách luôn khớp. */
  protected entries() {
    const filter = this.severity();
    return markedSegments(this.reading(), this.active())
      .map((entry) => ({ ...entry, issues: visibleIssues(entry.segment.issues, filter) }))
      .filter((e) => filter === 'ALL' || e.segment.id === this.active() || e.issues.length > 0);
  }

  protected quoteFor(segmentId: string): string | null {
    const selection = this.selection();
    return selection?.segmentId === segmentId ? selection.quote : null;
  }
}

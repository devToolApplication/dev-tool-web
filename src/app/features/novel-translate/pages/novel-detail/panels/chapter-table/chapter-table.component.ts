import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { AppPaginatorState } from '@shared/ui/primitives/paginator/paginator';
import type { Progress } from '../../../../models/novel-view';
import type { ChapterStatusRow } from '../../../../models/novel.model';
import { TranslationPipelineStore } from '../../../../stores/translation-pipeline.store';
import { FilterValue, toChapterFilters } from '../../novel-detail.vm';

@Component({
  selector: 'nt-chapter-table',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chapter-table.component.html',
  styleUrl: './chapter-table.component.css',
})
export class ChapterTableComponent {
  protected readonly pipelineStore = inject(TranslationPipelineStore);

  readonly rows = input.required<readonly ChapterStatusRow[]>();
  readonly page = input.required<TablePage>();
  readonly progress = input<Progress | null>(null);
  readonly filter = input<FilterValue>('');
  readonly target = input<number | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly canExecute = input(false);
  readonly translatingChapterId = input<string | null>(null);

  readonly filterChange = output<FilterValue>();
  readonly jump = output<number>();
  readonly read = output<ChapterStatusRow>();
  readonly translate = output<ChapterStatusRow>();
  readonly retry = output<void>();
  readonly paginate = output<AppPaginatorState>();

  protected readonly memorySteps = [0, 1, 2, 3] as const;
  /** Số chương đang gõ vào ô tìm. */
  protected readonly wanted = signal('');
  protected readonly filters = computed(() => toChapterFilters(this.progress()));

  protected onJump(event: Event): void {
    event.preventDefault();
    const chapter = Math.trunc(Number(this.wanted()));
    if (chapter) this.jump.emit(chapter);
  }
}

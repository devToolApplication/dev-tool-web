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
import type { ChapterAudio } from '../../../../models/audio.model';
import type { Progress } from '../../../../models/novel-view';
import type { ChapterStatusRow } from '../../../../models/novel.model';
import { TranslationPipelineStore } from '../../../../stores/translation-pipeline.store';
import { FilterValue, formatWaitingTime, toChapterFilters } from '../../novel-detail.vm';
import { selectable } from '../../../../stores/chapter-selection.store';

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
  readonly selected = input<ReadonlySet<string>>(new Set());
  readonly audio = input<ReadonlyMap<string, ChapterAudio>>(new Map());
  readonly canListen = input(false);
  readonly listen = output<ChapterStatusRow>();
  readonly waitingRetry = output<ChapterStatusRow>();
  readonly waitingStop = output<ChapterStatusRow>();

  readonly filterChange = output<FilterValue>();
  readonly jump = output<number>();
  readonly read = output<ChapterStatusRow>();
  readonly translate = output<ChapterStatusRow>();
  readonly retry = output<void>();
  readonly paginate = output<AppPaginatorState>();
  readonly pick = output<ChapterStatusRow>();
  readonly pickPage = output<boolean>();
  readonly pickRange = output<{ from: number; to: number }>();
  readonly pickAllUntranslated = output<void>();
  readonly selectingAll = input(false);

  protected readonly selectable = selectable;
  protected readonly from = signal('');
  protected readonly until = signal('');
  private readonly pickable = computed(() => this.rows().filter(selectable));
  protected readonly allPicked = computed(
    () =>
      this.pickable().length > 0 && this.pickable().every((r) => this.selected().has(r.chapterId)),
  );
  protected readonly somePicked = computed(
    () => !this.allPicked() && this.pickable().some((r) => this.selected().has(r.chapterId)),
  );

  protected onRange(event: Event): void {
    event.preventDefault();
    const from = Math.trunc(Number(this.from()));
    const to = Math.trunc(Number(this.until()));
    if (from > 0 && to > 0) this.pickRange.emit({ from, to });
  }

  protected readonly audioVariant = {
    CASTING: 'default',
    QUEUED: 'default',
    DONE: 'success',
    FAILED: 'danger',
    CANCELLED: 'muted',
  } as const;

  protected memorySteps(row: ChapterStatusRow): number[] {
    return Array.from({ length: Math.max(0, row.memoryTotal ?? 4) }, (_, index) => index);
  }

  /** Số chương đang gõ vào ô tìm. */
  protected readonly wanted = signal('');
  protected readonly filters = computed(() => toChapterFilters(this.progress()));
  protected readonly waitingTimes = computed(() =>
    Object.fromEntries(
      this.rows().map((row) => [row.chapterId, formatWaitingTime(row.waiting?.until ?? null)]),
    ),
  );

  protected onJump(event: Event): void {
    event.preventDefault();
    const chapter = Math.trunc(Number(this.wanted()));
    if (chapter) this.jump.emit(chapter);
  }
}

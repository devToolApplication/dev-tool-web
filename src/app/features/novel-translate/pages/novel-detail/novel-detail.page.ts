import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import { ChapterStatusApiService } from '../../api/chapter-status-api.service';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import { CHAPTER_STATES } from '../../models/novel.model';
import type { ChapterState, ChapterStatusRow } from '../../models/novel.model';
import { TranslationPipelineStore } from '../../stores/translation-pipeline.store';

/** Một trong các cỡ trang mà bộ phân trang dùng chung cho chọn. */
const PAGE_SIZE = 20;
/** Chu kỳ tải lại khi còn chương đang dịch (kể cả chương do lần mở trước hay người khác bấm). */
export const REFRESH_INTERVAL_MS = 5000;

@Component({
  selector: 'nt-novel-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [TranslationPipelineStore],
  templateUrl: './novel-detail.page.html',
  styleUrl: './novel-detail.page.css',
})
export class NovelDetailPage {
  private readonly api = inject(ChapterStatusApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  protected readonly permissions = inject(PermissionService);
  protected readonly pipelineStore = inject(TranslationPipelineStore);
  private request: Subscription | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly novelId = this.route.snapshot.paramMap.get('novelId') ?? '';
  protected readonly rows = signal<readonly ChapterStatusRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly translatingChapterId = signal<string | null>(null);
  protected readonly page = signal<TablePage>({ page: 0, size: PAGE_SIZE, totalElements: 0 });
  private readonly state = signal<ChapterState | null>(null);
  protected readonly filterValues = computed(() => ({ status: this.state() ?? 'ALL' }));
  protected readonly initialFilterValues = { status: 'ALL' };

  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));

  protected readonly filters: FilterPanelField[] = [
    {
      key: 'status',
      label: 'novelTranslate.chapters.col.state',
      type: 'select',
      options: [
        { label: 'novelTranslate.common.all', value: 'ALL' },
        ...CHAPTER_STATES.map((state) => ({ label: `novelTranslate.chapters.state.${state}`, value: state })),
      ],
    },
  ];

  protected readonly config: TableConfig<ChapterStatusRow> = {
    rowKey: (row) => row.chapterId,
    mobileLayout: 'cards',
    columns: [
      { key: 'chapterId', header: 'novelTranslate.chapters.col.title', type: 'custom', customTemplateKey: 'chapter', mobilePriority: 1 },
      { key: 'state', header: 'novelTranslate.chapters.col.state', type: 'custom', customTemplateKey: 'state', mobilePriority: 2 },
      {
        key: 'issueCount',
        header: 'novelTranslate.chapters.col.issueCount',
        type: 'custom',
        customTemplateKey: 'issues',
        value: (r) => r.issueCount,
        tone: (r) => (r.issueCount > 0 ? 'warning' : null),
        align: 'end',
        mobilePriority: 2,
      },
      { key: 'segmentCount', header: 'novelTranslate.chapters.col.segmentCount', type: 'number', value: (r) => r.segmentCount, align: 'end', hideBelow: 'md' },
      { key: 'actions', header: 'novelTranslate.chapters.col.actions', type: 'custom', customTemplateKey: 'actions', mobilePriority: 3 },
    ],
  };

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    // Reload when a pipeline is started (its chapter is now translating) and when it ends.
    const pipelineId = computed(() => this.pipelineStore.pipeline()?.pipelineId);
    effect(() => {
      pipelineId();
      this.pipelineStore.finished();
      untracked(() => this.load());
    });
  }

  /** Chương đã duyệt chờ người dùng xác nhận trước khi dịch đè. */
  protected readonly confirming = signal<ChapterStatusRow | null>(null);

  protected onTranslate(row: ChapterStatusRow): void {
    if (row.state === 'APPROVED') {
      this.confirming.set(row);
      return;
    }
    this.translate(row, false);
  }

  protected confirmTranslate(): void {
    const row = this.confirming();
    this.confirming.set(null);
    if (row) this.translate(row, true);
  }

  private translate(row: ChapterStatusRow, confirm: boolean): void {
    if (this.pipelineStore.isTriggering()) return;
    this.translatingChapterId.set(row.chapterId);
    this.pipelineStore.trigger(this.novelId, row.chapterId, confirm);
  }

  protected onPage(page: TablePage): void {
    this.page.set(page);
    this.load();
  }

  protected onFilter(values: Record<string, unknown>): void {
    const status = values['status'] as ChapterState | 'ALL' | null | undefined;
    this.state.set(status && status !== 'ALL' ? status : null);
    this.page.update((p) => ({ ...p, page: 0 }));
    this.load();
  }

  protected openReading(row: ChapterStatusRow): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.reading(this.novelId, row.chapterId)]);
  }

  protected openGlossary(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.glossary(this.novelId)]);
  }

  /** `silent`: tải lại định kỳ, giữ bảng đang hiện và bỏ qua lỗi thoáng qua. */
  protected load(silent = false): void {
    this.cancel();
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }
    this.request = this.api.list(this.novelId, this.page().page, this.page().size, this.state()).subscribe({
      next: (result) => {
        this.rows.set(result.items);
        this.page.update((p) => ({ ...p, totalElements: result.totalElements }));
        this.loading.set(false);
        this.scheduleRefresh();
      },
      error: (e: unknown) => {
        if (silent) {
          this.scheduleRefresh();
          return;
        }
        this.rows.set([]);
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.chapters.loadFailed'));
        this.loading.set(false);
      },
    });
  }

  private scheduleRefresh(): void {
    if (this.rows().some((row) => row.state === 'TRANSLATING')) {
      this.refreshTimer = setTimeout(() => this.load(true), REFRESH_INTERVAL_MS);
    }
  }

  private cancel(): void {
    this.request?.unsubscribe();
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
  }
}

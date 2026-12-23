import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, identity } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { AppTabItem } from '@shared/ui/primitives/tabs/tabs.component';
import type { AppPaginatorState } from '@shared/ui/primitives/paginator/paginator';
import { GenreApiService } from '../../api/genre-api.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { languagePair, progressOf } from '../../models/novel-view';
import { ChapterStatusApiService } from '../../api/chapter-status-api.service';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import { retryReload } from '@core/notifications/retry-reload';
import type {
  ChapterFilter,
  ChapterStatusRow,
  NovelRow,
  StateCounts,
} from '../../models/novel.model';
import { TranslationPipelineStore } from '../../stores/translation-pipeline.store';

/** Một trong các cỡ trang mà bộ phân trang dùng chung cho chọn. */
const PAGE_SIZE = 20;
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
  private readonly novelsApi = inject(NovelsApiService);
  private readonly genreApi = inject(GenreApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  protected readonly permissions = inject(PermissionService);
  protected readonly pipelineStore = inject(TranslationPipelineStore);
  private readonly socket = inject(NOTIFICATION_SOCKET);
  private readonly refreshes = inject(ResourceRefreshService);
  protected readonly offline = computed(() => this.socket.status() !== 'connected');
  private request: Subscription | null = null;

  protected readonly novelId = this.route.snapshot.paramMap.get('novelId') ?? '';
  protected readonly rows = signal<readonly ChapterStatusRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly translatingChapterId = signal<string | null>(null);
  protected readonly page = signal<TablePage>({ page: 0, size: PAGE_SIZE, totalElements: 0 });
  protected readonly state = signal<ChapterFilter | null>(null);

  protected readonly memorySteps = [0, 1, 2, 3] as const;
  /** Số chương đang gõ vào ô tìm, và chương vừa nhảy tới. */
  protected readonly wanted = signal<number | null>(null);
  protected readonly target = signal<number | null>(null);

  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));

  protected readonly novel = signal<NovelRow | null>(null);
  protected readonly genres = signal<readonly string[]>([]);
  private readonly counts = signal<StateCounts | null>(null);
  protected readonly progress = computed(() => {
    const counts = this.counts() ?? this.novel()?.statusCounts;
    return counts ? progressOf(counts) : null;
  });
  protected readonly languages = computed(() => {
    const novel = this.novel();
    return novel ? languagePair(novel.sourceLanguage, novel.targetLanguage) : '';
  });

  protected readonly canRead = computed(() => this.permissions.has('NOVEL_TRANSLATE_READ'));
  protected readonly tab = signal('chapters');
  protected readonly tabs = computed<AppTabItem[]>(() => [
    { label: 'novelTranslate.chapters.title', value: 'chapters' },
    ...(this.canRead()
      ? [
          { label: 'novelTranslate.context.tab.terms', value: 'terms' },
          { label: 'novelTranslate.context.tab.facts', value: 'facts' },
          { label: 'novelTranslate.context.tab.genres', value: 'genres' },
          { label: 'novelTranslate.context.tab.style', value: 'style' },
          { label: 'novelTranslate.context.tab.address', value: 'address' },
          { label: 'novelTranslate.context.tab.rules', value: 'rules' },
        ]
      : []),
  ]);

  protected readonly filters = computed(() => {
    const p = this.progress();
    const option = (value: ChapterFilter | null, label: string, count: number | undefined) => ({
      value,
      label,
      count,
    });
    return [
      option(null, 'novelTranslate.common.all', p?.total),
      option('NEEDS_REVIEW', 'novelTranslate.chapters.state.NEEDS_REVIEW', p?.review),
      option('TRANSLATING', 'novelTranslate.chapters.state.TRANSLATING', p?.running),
      option('QA_PASSED,APPROVED', 'novelTranslate.chapters.done', p?.done),
      option('NOT_TRANSLATED', 'novelTranslate.chapters.state.NOT_TRANSLATED', p?.pending),
    ];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    // Reload when a pipeline is started (its chapter is now translating) and when it ends.
    this.loadHeader();
    const pipelineId = computed(() => this.pipelineStore.pipeline()?.pipelineId);
    effect(() => {
      pipelineId();
      this.pipelineStore.finished();
      untracked(() => this.load());
    });
    // Mọi pipeline, kể cả do người khác bấm: danh sách chương tự cập nhật.
    this.refreshes
      .watch('translation.pipeline')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(!this.loading()));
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

  protected onPaginate(state: AppPaginatorState): void {
    this.onPage({ ...this.page(), page: state.page, size: state.rows });
  }

  protected onPage(page: TablePage): void {
    this.page.set(page);
    this.load();
  }

  /** Chương được đánh số liền từ 1, nên trang chứa nó tính được từ số chương. */
  protected jump(): void {
    const number = this.wanted();
    const total = this.progress()?.total || number;
    if (!number || !total) return;
    const position = Math.min(Math.max(1, Math.trunc(number)), total);
    this.target.set(position);
    this.state.set(null);
    this.page.update((p) => ({ ...p, page: Math.floor((position - 1) / p.size) }));
    this.load();
  }

  protected onFilter(status: ChapterFilter | null): void {
    this.state.set(status);
    this.page.update((p) => ({ ...p, page: 0 }));
    this.load();
  }

  protected openReading(row: ChapterStatusRow): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.reading(this.novelId, row.chapterId)]);
  }

  /** Khi mất kênh sự kiện: tự tải lại cả danh sách và trạng thái pipeline. */
  protected refresh(): void {
    this.pipelineStore.refreshNow();
    this.load();
  }

  protected back(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novels]);
  }

  /** Dịch chương chưa dịch đầu tiên, dù nó nằm ở trang nào. */
  protected translateNext(): void {
    this.api.list(this.novelId, 0, 1, 'NOT_TRANSLATED').subscribe({
      next: (result) => {
        if (result.items[0]) this.translate(result.items[0], false);
      },
      error: (e: unknown) =>
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.chapters.loadFailed')),
    });
  }

  /** Tên, bìa và thể loại: lỗi thì trang vẫn dùng được, chỉ thiếu phần đầu. */
  private loadHeader(): void {
    this.novelsApi.get(this.novelId).subscribe({
      next: (novel) => {
        this.novel.set(novel);
        this.genreApi.list().subscribe({
          next: (all) => {
            const names = novel.genreIds
              .map((id) => all.find((g) => g.id === id)?.name)
              .filter((n): n is string => !!n);
            this.genres.set(names.length ? names : [novel.category ?? novel.genre].filter(Boolean));
          },
          error: () => undefined,
        });
      },
      error: () => undefined,
    });
  }

  /** `silent`: tải lại theo sự kiện, giữ bảng đang hiện; lỗi thì thử lại rồi bỏ qua. */
  protected load(silent = false): void {
    this.cancel();
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }
    this.request = this.api
      .list(this.novelId, this.page().page, this.page().size, this.state())
      .pipe(silent ? retryReload() : identity)
      .subscribe({
        next: (result) => {
          this.rows.set(result.items);
          this.page.update((p) => ({ ...p, totalElements: result.totalElements }));
          this.counts.set(result.counts);
          this.loading.set(false);
          this.error.set(null);
        },
        error: (e: unknown) => {
          if (silent) return;
          this.rows.set([]);
          this.error.set(
            extractErrorMessage(e) ?? this.i18n.t('novelTranslate.chapters.loadFailed'),
          );
          this.loading.set(false);
        },
      });
  }

  private cancel(): void {
    this.request?.unsubscribe();
  }
}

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
import { Subscription, distinctUntilChanged, identity, map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import { ToastService } from '@core/notifications/toast.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { AppPaginatorState } from '@shared/ui/primitives/paginator/paginator';
import { GenreApiService } from '../../api/genre-api.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { progressOf } from '../../models/novel-view';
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
import { toDetailTab, toDetailTabs } from './novel-detail.vm';
import { BatchStore } from '../../stores/batch.store';
import { ChapterSelectionStore } from '../../stores/chapter-selection.store';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { audioSelection } from '../../models/audio-view';
import { AudioStore } from '../../stores/audio.store';
import { ProposalStore } from '../../stores/proposal.store';
import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { ChapterRunHistoryStore } from '../../stores/chapter-run-history.store';

/** Số chương tối đa một lần soát ngữ cảnh. */
const MAX_REVIEWED = 50;

/** Một trong các cỡ trang mà bộ phân trang dùng chung cho chọn. */
const PAGE_SIZE = 20;
@Component({
  selector: 'nt-novel-detail-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    TranslationPipelineStore,
    BatchStore,
    ChapterSelectionStore,
    ProposalStore,
    AudioStore,
    ChapterRunHistoryStore,
  ],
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
  protected readonly batchStore = inject(BatchStore);
  protected readonly selection = inject(ChapterSelectionStore);
  protected readonly proposals = inject(ProposalStore);
  protected readonly audio = inject(AudioStore);
  protected readonly runHistory = inject(ChapterRunHistoryStore);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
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
  protected readonly state = signal<ChapterFilter | null>(
    this.filterFromQuery(this.route.snapshot.queryParamMap?.get('status') ?? null),
  );

  /** Chương vừa nhảy tới. */
  protected readonly target = signal<number | null>(null);
  protected readonly runHistoryOpen = signal(false);
  protected readonly runHistoryChapter = signal<ChapterStatusRow | null>(null);
  protected readonly stoppingAll = signal(false);

  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));

  protected readonly novel = signal<NovelRow | null>(null);
  protected readonly genres = signal<readonly string[]>([]);
  private readonly counts = signal<StateCounts | null>(null);
  protected readonly progress = computed(() => {
    const counts = this.counts() ?? this.novel()?.statusCounts;
    return counts ? progressOf(counts) : null;
  });
  protected readonly canRead = computed(() => this.permissions.has('NOVEL_TRANSLATE_READ'));
  protected readonly tab = signal(
    toDetailTab(this.route.snapshot.queryParamMap?.get('tab') ?? null, this.canRead()),
  );
  protected readonly visibleTab = computed(() =>
    this.canRead() ? this.tab() : 'chapters',
  );
  protected readonly tabs = computed(() => toDetailTabs(this.canRead(), this.proposals.pendingCount()));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    // Reload when a pipeline is started (its chapter is now translating) and when it ends.
    this.loadHeader();
    const pipelineId = computed(() => this.pipelineStore.pipeline()?.pipelineId);
    effect(() => {
      pipelineId();
      this.pipelineStore.finished();
      this.pipelineStore.queuedNotice();
      untracked(() => this.load());
    });
    this.batchStore.load(this.novelId);
    if (this.canRead()) this.audio.load(this.novelId);
    if (this.canRead()) this.proposals.load(this.novelId);
    effect(() => {
      if (!this.batchStore.changes()) return;
      untracked(() => {
        this.load(true);
        if (this.canRead()) this.proposals.load(this.novelId);
      });
    });
    // Mọi pipeline, kể cả do người khác bấm: danh sách chương tự cập nhật.
    this.refreshes
      .watch('translation.pipeline')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(!this.loading()));
    this.route.queryParamMap
      ?.pipe(
        distinctUntilChanged((left, right) => left.get('status') === right.get('status')),
        takeUntilDestroyed(),
      )
      .subscribe((params) => {
        const next = this.filterFromQuery(params.get('status'));
        if (next !== this.state()) {
          this.state.set(next);
          this.page.update((current) => ({ ...current, page: 0 }));
          this.load();
        }
      });
    this.route.queryParamMap
      ?.pipe(map((params) => params.get('tab')), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.tab.set(toDetailTab(value, this.canRead())));
  }

  protected selectTab(value: string): void {
    this.tab.set(toDetailTab(value, this.canRead()));
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: value },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Chương đã duyệt chờ người dùng xác nhận trước khi dịch đè. */
  protected readonly confirming = signal<ChapterStatusRow | null>(null);

  /** Dịch lại cả chương đã có bản dịch; chương đã duyệt thì không bao giờ. */
  protected readonly retranslate = signal(false);
  protected readonly queuedResult = signal<string | null>(null);
  private readonly translatable = computed(() =>
    this.selection
      .rows()
      .filter((r) => r.state !== 'APPROVED' && (this.retranslate() || !r.hasTranslation)),
  );
  protected readonly bar = computed(() => {
    const rows = this.selection.rows();
    if (!rows.length) return null;
    const translated = rows.filter((r) => r.hasTranslation).length;
    const t = (key: string) => this.i18n.t(`novelTranslate.batch.${key}`);
    return {
      title: `${t('selected')} ${rows.length} ${t('chapterUnit')}`,
      detail:
        `${translated} ${t('translated')} · ${rows.length - translated} ${t('untranslated')}` +
        (translated > MAX_REVIEWED
          ? ` · ${t('reviewTooMany')}`
          : translated
            ? ` · ${t('reviewOneRun')} ${translated} ${t('reviewOneRunEnd')}`
            : ''),
      review: `${t('review')} ${translated} ${t('chapterUnit')}`,
      reviewable: translated > 0 && translated <= MAX_REVIEWED,
      translate: `${t('translate')} ${this.translatable().length} ${t('chapterUnit')}`,
      count: this.translatable().length,
    };
  });

  protected readonly canListen = computed(() => this.permissions.has('FILE_READ'));
  protected readonly audioBar = computed(() => {
    const picked = audioSelection(this.selection.rows(), this.audio.byChapter());
    const t = (key: string) => this.i18n.t(`novelTranslate.audio.${key}`);
    const unit = this.i18n.t('novelTranslate.batch.chapterUnit');
    return {
      ...picked,
      convertLabel: `${t('convert')} ${picked.convert.length} ${unit}`,
      cancelLabel: `${t('cancel')} ${picked.cancel.length} ${unit}`,
    };
  });

  protected convertSelected(): void {
    const ids = this.audioBar().convert;
    if (ids.length) this.audio.convert(ids, () => this.selection.clear());
  }

  protected async cancelSelected(): Promise<void> {
    const ids = this.audioBar().cancel;
    if (!ids.length) return;
    const ok = await this.confirm.confirm({
      title: 'novelTranslate.audio.cancelConfirm.title',
      message: this.i18n.t('novelTranslate.audio.cancelConfirm.message').replace('{count}', String(ids.length)),
      confirmText: 'novelTranslate.audio.cancel',
      variant: 'warning',
    });
    if (ok) this.audio.cancel(ids, () => this.selection.clear());
  }

  protected onRetryWaiting(row: ChapterStatusRow): void {
    void this.pipelineStore.retryWaiting(this.novelId, row.chapterId).then(
      () => this.toast.success('novelTranslate.waiting.retryQueued'),
      (error: unknown) =>
        this.toast.error(
          extractErrorMessage(error) ?? this.i18n.t('novelTranslate.waiting.actionFailed'),
        ),
    );
  }

  protected async onStopWaiting(row: ChapterStatusRow): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'novelTranslate.waiting.stopTitle',
      message: 'novelTranslate.waiting.stopBody',
      confirmText: 'novelTranslate.waiting.stop',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await this.pipelineStore.stopWaiting(this.novelId, row.chapterId);
      this.toast.success('novelTranslate.waiting.stopped');
    } catch (error: unknown) {
      this.toast.error(
        extractErrorMessage(error) ?? this.i18n.t('novelTranslate.waiting.actionFailed'),
      );
    }
  }

  protected listen(row: ChapterStatusRow): void {
    const fileId = this.audio.byChapter().get(row.chapterId)?.fileId;
    if (fileId) this.audio.listen(fileId, `${row.position}. ${row.title}`);
  }

  protected translateSelected(): void {
    const ids = this.translatable().map((r) => r.chapterId);
    if (!ids.length) return;
    this.queuedResult.set(null);
    this.batchStore.translate(ids, this.retranslate(), ({ queued, skipped }) => {
      this.selection.clear();
      this.retranslate.set(false);
      const t = (key: string) => this.i18n.t(`novelTranslate.batch.${key}`);
      this.queuedResult.set(
        `${t('queued')} ${queued} ${t('chapterUnit')}` + (skipped ? `, ${t('skipped')} ${skipped}.` : '.'),
      );
      this.load(true);
    });
  }

  protected reviewSelected(): void {
    const ids = this.selection
      .rows()
      .filter((r) => r.hasTranslation)
      .map((r) => r.chapterId);
    if (!ids.length || ids.length > MAX_REVIEWED) return;
    this.queuedResult.set(null);
    this.batchStore.review(ids, () => this.selection.clear());
  }

  protected reviewAgain(chapterIds: readonly string[]): void {
    this.batchStore.review(chapterIds, () => undefined);
  }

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
  protected jump(chapter: number): void {
    const total = this.progress()?.total || chapter;
    const position = Math.min(Math.max(1, chapter), total);
    this.target.set(position);
    this.state.set(null);
    this.syncStatusUrl(null);
    this.page.update((p) => ({ ...p, page: Math.floor((position - 1) / p.size) }));
    this.load();
  }

  protected onFilter(status: ChapterFilter | null): void {
    this.state.set(status);
    this.page.update((p) => ({ ...p, page: 0 }));
    this.load();
    this.syncStatusUrl(status);
  }

  private syncStatusUrl(status: ChapterFilter | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private filterFromQuery(value: string | null): ChapterFilter | null {
    return value === 'NOT_TRANSLATED' ||
      value === 'TRANSLATING' ||
      value === 'NEEDS_REVIEW' ||
      value === 'QA_PASSED' ||
      value === 'APPROVED' ||
      value === 'QA_PASSED,APPROVED'
      ? value
      : null;
  }

  protected openReading(row: ChapterStatusRow): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.reading(this.novelId, row.chapterId)]);
  }

  protected openRunHistory(row: ChapterStatusRow): void {
    if (row.state === 'NOT_TRANSLATED') return;
    this.runHistoryChapter.set(row);
    this.runHistoryOpen.set(true);
    this.runHistory.load(this.novelId, row.chapterId);
  }

  protected onRunHistoryOpenChange(open: boolean): void {
    this.runHistoryOpen.set(open);
    if (!open) {
      this.runHistoryChapter.set(null);
      this.runHistory.clear();
    }
  }

  protected retryRunHistory(): void {
    this.runHistory.retry();
  }

  protected async onCancelRun(run: WorkflowRunDto): Promise<void> {
    if (!this.canExecute() || run.status !== 'RUNNING') return;
    const confirmed = await this.confirm.confirm({
      title: 'novelTranslate.runHistory.cancelTitle',
      message: 'novelTranslate.runHistory.cancelBody',
      confirmText: 'novelTranslate.runHistory.cancel',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await this.pipelineStore.cancelRun(this.novelId, run.runId);
      this.runHistory.retry();
      this.toast.success('novelTranslate.runHistory.cancelSent');
    } catch (error: unknown) {
      this.toast.error(
        extractErrorMessage(error) ?? this.i18n.t('novelTranslate.runHistory.cancelFailed'),
      );
    }
  }

  protected async onStopAll(): Promise<void> {
    if (!this.canExecute() || this.stoppingAll()) return;
    const confirmed = await this.confirm.confirm({
      title: 'novelTranslate.stopAll.title',
      message: 'novelTranslate.stopAll.body',
      confirmText: 'novelTranslate.stopAll.action',
      variant: 'danger',
    });
    if (!confirmed) return;

    this.stoppingAll.set(true);
    try {
      const result = await this.pipelineStore.stopNovel(this.novelId);
      if (result.failed > 0) {
        const detail = this.i18n
          .t('novelTranslate.stopAll.failedCount')
          .replace('{count}', String(result.failed));
        this.toast.error('novelTranslate.stopAll.partial', detail);
      } else {
        this.toast.success('novelTranslate.stopAll.sent');
      }
      this.load(true);
    } catch (error: unknown) {
      this.toast.error(
        extractErrorMessage(error) ?? this.i18n.t('novelTranslate.stopAll.failed'),
      );
    } finally {
      this.stoppingAll.set(false);
    }
  }

  protected openRunTimeline(run: WorkflowRunDto): void {
    this.runHistoryOpen.set(false);
    this.runHistoryChapter.set(null);
    this.runHistory.clear();
    void this.router.navigate(['/workflow/runs', run.runId]);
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
    this.api.list(this.novelId, 0, 1, 'NOT_TRANSLATED', true).subscribe({
      next: (result) => {
        if (result.items[0]) this.translate(result.items[0], false);
        else this.error.set(this.i18n.t('novelTranslate.chapters.nothingNext'));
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

import { DestroyRef, Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, defer, switchMap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import { retryReload } from '@core/notifications/retry-reload';
import { ToastService } from '@core/notifications/toast.service';
import { ReviewsApiService } from '../api/reviews-api.service';
import { RunsApiService } from '../api/runs-api.service';
import type { Review, ReviewItem } from '../models/review/review.model';
import type { LossAnalysis, Run } from '../models/run/run.model';
import { AiJobsStore } from './ai-jobs.store';
import { flattenItems } from '../pages/run-report/tabs/review/review-tab.vm';
import type { RunTab } from '../pages/run-report/run-report.vm';

const ACTIVE = new Set(['QUEUED', 'RUNNING']);

/** Mã lỗi run mà BE ghi vào `errorCode`; có câu giải thích trong i18n. */
const RUN_ERROR_CODES = ['NO_ELIGIBLE_WINDOW', 'RUN_TIMEOUT', 'INTERNAL_ERROR', 'TRADE_BOT_DEPENDENCY_UNAVAILABLE'];

export function runErrorText(error: string | null): string {
  if (error === null) return 'tradeBot.common.loadFailed';
  return RUN_ERROR_CODES.includes(error) ? `tradeBot.runReport.errorCode.${error}` : error;
}

@Injectable()
export class RunReportStore implements OnDestroy {
  private readonly api = inject(RunsApiService);
  private readonly reviewsApi = inject(ReviewsApiService);
  private readonly refresh = inject(ResourceRefreshService);
  private readonly toast = inject(ToastService);
  private readonly aiJobs = inject(AiJobsStore);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _run = signal<Run | null>(null);
  readonly run = this._run.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  /** Lỗi tải trang (không phải lỗi của lần chạy). */
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _activeTab = signal<RunTab>('review');
  readonly activeTab = this._activeTab.asReadonly();
  private readonly _reviews = signal<readonly Review[]>([]);
  readonly reviews = this._reviews.asReadonly();
  private readonly _reviewsLoading = signal(false);
  readonly reviewsLoading = this._reviewsLoading.asReadonly();
  private readonly _reviewsError = signal<string | null>(null);
  readonly reviewsError = this._reviewsError.asReadonly();
  /** Bản review đang xem; `null` = bản mới nhất. */
  private readonly _selectedReviewVersion = signal<number | null>(null);
  readonly selectedReviewVersion = this._selectedReviewVersion.asReadonly();
  private readonly _selectedItemId = signal<string | null>(null);
  readonly selectedItemId = this._selectedItemId.asReadonly();
  readonly hasReview = computed(() => this.reviews().length > 0);
  readonly currentReview = computed<Review | null>(() => {
    const list = this.reviews();
    const v = this.selectedReviewVersion();
    return (v === null ? null : list.find((r) => r.version === v)) ?? list[list.length - 1] ?? null;
  });
  readonly reviewItems = computed<readonly ReviewItem[]>(() => flattenItems(this.currentReview()));

  private readonly _lossAnalysis = signal<LossAnalysis | null>(null);
  readonly lossAnalysis = this._lossAnalysis.asReadonly();
  private readonly _lossLoading = signal(false);
  readonly lossLoading = this._lossLoading.asReadonly();
  private readonly _lossError = signal<string | null>(null);
  readonly lossError = this._lossError.asReadonly();

  private readonly _siblingRuns = signal<readonly Run[]>([]);
  /** Các run cùng setup, dùng để chọn run đối chiếu. */
  readonly siblingRuns = this._siblingRuns.asReadonly();
  private readonly _isReportBusy = signal(false);
  readonly isReportBusy = this._isReportBusy.asReadonly();

  readonly isActive = computed(() => ACTIVE.has(this.run()?.status ?? ''));
  /** Lần chạy FAILED: thông điệp để `app-error-state` hiển thị. */
  readonly failure = computed(() => (this.run()?.status === 'FAILED' ? runErrorText(this.run()?.errorMessage ?? null) : null));

  private runId = '';
  private watchSub: Subscription | null = null;
  private reloadSub: Subscription | null = null;
  /** Có sự kiện đến lúc run còn đang tải: đọc lại sau khi tải xong. */
  private missed = false;
  private loadSeq = 0;
  /** Đã gọi loss-analysis cho run này (kể cả khi lỗi): không tự gọi lại, chỉ `reloadLoss` mới gọi lại. */
  private lossRequested = false;

  constructor() {
    // AI review xong run này, hoặc trả lời comment (có thể kéo theo bản review mới): tải lại review.
    this.aiJobs.finished$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((j) => {
      if (j.status !== 'SUCCEEDED') return;
      if (j.type === 'REVIEW_RUN' && j.target['runId'] === this.runId) this.loadReviews(true);
      if (j.type === 'REPLY_THREADS') this.loadReviews(false);
    });
  }

  load(runId: string): void {
    this.stopWatching();
    this.runId = runId;
    this.missed = false;
    this.lossRequested = false;
    this._run.set(null);
    this._lossAnalysis.set(null);
    this._lossError.set(null);
    this._reviews.set([]);
    this._reviewsError.set(null);
    this._selectedReviewVersion.set(null);
    this._selectedItemId.set(null);
    this._isLoading.set(true);
    this._error.set(null);
    const seq = ++this.loadSeq;
    // Theo dõi trước khi đọc để không lỡ sự kiện đến trong lúc đang đọc.
    this.watchSub = this.refresh.watch('backtest.run', () => this.runId).subscribe(() => this.reloadRun());
    this.api.getRun(runId).subscribe({
      next: (r) => {
        if (seq !== this.loadSeq) return;
        this._run.set(r);
        this._isLoading.set(false);
        if (this.missed) this.reloadRun();
        this.ensureTabData();
        this.loadSideData();
      },
      error: (e: unknown) => {
        if (seq !== this.loadSeq) return;
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
        this._isLoading.set(false);
      },
    });
  }

  private loadSideData(): void {
    this.loadReviews(false);
  }

  /** Tải lại review; `selectLatest` chọn bản mới nhất (sau khi AI vừa chạy xong). */
  loadReviews(selectLatest: boolean): void {
    const seq = this.loadSeq;
    this._reviewsLoading.set(true);
    this._reviewsError.set(null);
    this.reviewsApi.listReviews(this.runId).subscribe({
      next: (list) => {
        if (seq !== this.loadSeq) return;
        this._reviews.set([...list].sort((a, b) => a.version - b.version));
        if (selectLatest) this._selectedReviewVersion.set(null);
        this._reviewsLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.loadSeq) return;
        this._reviewsError.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
        this._reviewsLoading.set(false);
      },
    });
  }

  selectReviewVersion(version: number | null): void {
    this._selectedReviewVersion.set(version);
    const id = this.selectedItemId();
    if (id && !this.reviewItems().some((i) => i.id === id)) this._selectedItemId.set(null);
  }

  selectReviewItem(id: string | null): void {
    this._selectedItemId.set(id);
  }

  selectNextItem(): void {
    this.moveSelection(1);
  }

  selectPrevItem(): void {
    this.moveSelection(-1);
  }

  private moveSelection(step: 1 | -1): void {
    const items = this.reviewItems();
    if (!items.length) return;
    const at = items.findIndex((i) => i.id === this.selectedItemId());
    const next = at < 0 ? (step === 1 ? 0 : items.length - 1) : Math.min(items.length - 1, Math.max(0, at + step));
    this._selectedItemId.set(items[next].id);
  }

  setTab(tab: RunTab): void {
    this._activeTab.set(tab);
    this.ensureTabData();
  }

  reloadLoss(): void {
    this._lossAnalysis.set(null);
    this.lossRequested = false;
    this.ensureTabData();
  }

  /** Chỉ tải dữ liệu tab khi mở lần đầu. Số liệu và theo coin nằm sẵn trong `run`. */
  private ensureTabData(): void {
    if (this.activeTab() !== 'loss' || !this.run() || this.lossRequested) return;
    this.lossRequested = true;
    const seq = this.loadSeq;
    this._lossLoading.set(true);
    this._lossError.set(null);
    this.api.getLossAnalysis(this.runId).subscribe({
      next: (a) => {
        if (seq !== this.loadSeq) return;
        this._lossAnalysis.set(a);
        this._lossLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.loadSeq) return;
        this._lossError.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
        this._lossLoading.set(false);
      },
    });
  }

  /** Đọc lại run còn đang chạy: theo sự kiện, hoặc người dùng bấm làm mới khi mất kết nối. */
  reloadRun(): void {
    if (this.isLoading()) {
      this.missed = true;
      return;
    }
    this.missed = false;
    if (!this.isActive()) return;
    this.reloadSub?.unsubscribe();
    this.reloadSub = defer(() => this.api.getRun(this.runId))
      .pipe(retryReload())
      .subscribe({ next: (r) => this._run.set(r), error: () => undefined });
  }

  loadSiblingRuns(): void {
    const r = this.run();
    if (!r) return;
    this.api.searchRuns({ setupCode: r.setupCode, size: 50 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => this._siblingRuns.set(p.items),
      error: () => this._siblingRuns.set([]),
    });
  }

  /** Tạo báo cáo rồi tải HTML; `onReady` nhận nội dung để mở. Lỗi hiện toast, không cần page xử lý. */
  exportReport(onReady: (html: string) => void): void {
    this._isReportBusy.set(true);
    this.api.createReport(this.runId).pipe(switchMap(({ reportId }) => this.api.getReportHtml(reportId)), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (html) => {
        this._isReportBusy.set(false);
        onReady(html);
      },
      error: () => {
        this._isReportBusy.set(false);
        this.toast.error('tradeBot.runReport.reportFailed');
      },
    });
  }

  private stopWatching(): void {
    this.watchSub?.unsubscribe();
    this.reloadSub?.unsubscribe();
    this.watchSub = null;
    this.reloadSub = null;
  }

  ngOnDestroy(): void {
    this.loadSeq++;
    this.stopWatching();
  }
}

import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { EMPTY, Subscription, fromEvent, map, startWith, switchMap, timer } from 'rxjs';
import { exhaustMap } from 'rxjs/operators';
import { extractErrorMessage } from '@core/http/error-message';
import { ReviewsApiService } from '../api/reviews-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { ThreadsApiService } from '../api/threads-api.service';
import type { LossAnalysis, Run } from '../models/run/run.model';
import type { RunTab } from '../pages/run-report/run-report.vm';

export const RUN_POLL_INTERVAL_MS = 5000;
const ACTIVE = new Set(['QUEUED', 'RUNNING']);

@Injectable()
export class RunReportStore implements OnDestroy {
  private readonly api = inject(RunsApiService);
  private readonly reviewsApi = inject(ReviewsApiService);
  private readonly threadsApi = inject(ThreadsApiService);
  private readonly doc = inject(DOCUMENT);

  readonly run = signal<Run | null>(null);
  readonly isLoading = signal(false);
  /** Lỗi tải trang (không phải lỗi của lần chạy). */
  readonly error = signal<string | null>(null);
  readonly activeTab = signal<RunTab>('review');
  /** Số thảo luận của run (nút "Thảo luận (N)") và đã có review AI hay chưa. Lỗi hai thứ này không chặn trang. */
  readonly threadCount = signal(0);
  readonly hasReview = signal(false);

  readonly lossAnalysis = signal<LossAnalysis | null>(null);
  readonly lossLoading = signal(false);
  readonly lossError = signal<string | null>(null);

  readonly isActive = computed(() => ACTIVE.has(this.run()?.status ?? ''));
  /** Lần chạy FAILED: thông điệp để `app-error-state` hiển thị. */
  readonly failure = computed(() => (this.run()?.status === 'FAILED' ? (this.run()?.errorMessage ?? 'tradeBot.common.loadFailed') : null));

  private runId = '';
  private pollSub: Subscription | null = null;
  private loadSeq = 0;

  load(runId: string): void {
    this.stopPolling();
    this.runId = runId;
    this.run.set(null);
    this.lossAnalysis.set(null);
    this.lossError.set(null);
    this.threadCount.set(0);
    this.hasReview.set(false);
    this.isLoading.set(true);
    this.error.set(null);
    const seq = ++this.loadSeq;
    this.api.getRun(runId).subscribe({
      next: (r) => {
        if (seq !== this.loadSeq) return;
        this.run.set(r);
        this.isLoading.set(false);
        if (ACTIVE.has(r.status)) this.startPolling();
        this.ensureTabData();
        this.loadSideCounts(runId, seq);
      },
      error: (e: unknown) => {
        if (seq !== this.loadSeq) return;
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
        this.isLoading.set(false);
      },
    });
  }

  private loadSideCounts(runId: string, seq: number): void {
    this.threadsApi.searchThreads({ runId, size: 1 }).subscribe({
      next: (p) => seq === this.loadSeq && this.threadCount.set(p.totalElements),
      error: () => undefined,
    });
    this.reviewsApi.listReviews(runId).subscribe({
      next: (r) => seq === this.loadSeq && this.hasReview.set(r.length > 0),
      error: () => undefined,
    });
  }

  setTab(tab: RunTab): void {
    this.activeTab.set(tab);
    this.ensureTabData();
  }

  reloadLoss(): void {
    this.lossAnalysis.set(null);
    this.ensureTabData();
  }

  /** Chỉ tải dữ liệu tab khi mở lần đầu. Số liệu và theo coin nằm sẵn trong `run`. */
  private ensureTabData(): void {
    if (this.activeTab() !== 'loss' || !this.run() || this.lossAnalysis() || this.lossLoading()) return;
    const seq = this.loadSeq;
    this.lossLoading.set(true);
    this.lossError.set(null);
    this.api.getLossAnalysis(this.runId).subscribe({
      next: (a) => {
        if (seq !== this.loadSeq) return;
        this.lossAnalysis.set(a);
        this.lossLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.loadSeq) return;
        this.lossError.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
        this.lossLoading.set(false);
      },
    });
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollSub = fromEvent(this.doc, 'visibilitychange')
      .pipe(
        startWith(null),
        map(() => this.doc.visibilityState === 'visible'),
        switchMap((visible) => (visible ? timer(RUN_POLL_INTERVAL_MS, RUN_POLL_INTERVAL_MS) : EMPTY)),
        exhaustMap(() => this.api.getRun(this.runId)),
      )
      .subscribe({
        next: (r) => {
          this.run.set(r);
          if (!ACTIVE.has(r.status)) this.stopPolling();
        },
        error: () => this.stopPolling(),
      });
  }

  private stopPolling(): void {
    this.pollSub?.unsubscribe();
    this.pollSub = null;
  }

  ngOnDestroy(): void {
    this.loadSeq++;
    this.stopPolling();
  }
}

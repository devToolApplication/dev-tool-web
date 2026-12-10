import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { EMPTY, Subscription, exhaustMap, fromEvent, map, startWith, switchMap, timer } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { OpsApiService } from '../api/ops-api.service';
import type { AiJob } from '../models/ai-job/ai-job.model';
import type { OpsOverview, OpsSection } from '../models/ops/ops.model';
import { AiJobsStore } from './ai-jobs.store';

export const OPS_REFRESH_MS = 10_000;

/** Vận hành: tự làm mới mỗi 10 giây khi tab hiển thị; lỗi theo từng khối; huỷ run. */
@Injectable()
export class OperationsStore implements OnDestroy {
  private readonly api = inject(OpsApiService);
  private readonly jobsApi = inject(AiJobsApiService);
  private readonly aiJobs = inject(AiJobsStore);
  private readonly toast = inject(ToastService);
  private readonly doc = inject(DOCUMENT);
  private sub: Subscription | null = null;
  private seq = 0;

  readonly overview = signal<OpsOverview | null>(null);
  readonly isLoading = signal(false);
  /** Lỗi cả trang (toàn bộ overview). */
  readonly error = signal<string | null>(null);
  readonly activeJobs = signal<readonly AiJob[]>([]);
  readonly cancelling = signal<ReadonlySet<string>>(new Set());
  readonly updatedAt = computed(() => this.overview()?.updatedAt ?? null);
  readonly sectionErrors = computed(() => this.overview()?.sectionErrors ?? {});

  sectionError(section: OpsSection): string | null {
    return this.sectionErrors()[section] ?? null;
  }

  /** Tải ngay rồi làm mới mỗi 10 giây; tạm dừng khi tab ẩn. */
  start(): void {
    this.stop();
    this.refresh();
    this.sub = fromEvent(this.doc, 'visibilitychange')
      .pipe(
        startWith(null),
        map(() => this.doc.visibilityState === 'visible'),
        switchMap((visible) => (visible ? timer(OPS_REFRESH_MS, OPS_REFRESH_MS) : EMPTY)),
        exhaustMap(() => {
          this.refresh();
          return EMPTY;
        }),
      )
      .subscribe();
  }

  stop(): void {
    this.sub?.unsubscribe();
    this.sub = null;
  }

  refresh(): void {
    const seq = ++this.seq;
    this.isLoading.set(this.overview() === null);
    this.api.getOverview().subscribe({
      next: (o) => {
        if (seq !== this.seq) return;
        this.overview.set(o);
        this.error.set(null);
        this.isLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.operations.loadFailed');
        this.isLoading.set(false);
      },
    });
    this.jobsApi.searchJobs({ status: 'RUNNING', size: 20 }).subscribe({ next: (p) => seq === this.seq && this.activeJobs.set(p.items), error: () => undefined });
  }

  cancelRun(runId: string): void {
    this.cancelling.update((s) => new Set(s).add(runId));
    this.api.cancelRun(runId).subscribe({
      next: () => {
        this.release(runId);
        this.refresh();
      },
      error: (e: unknown) => {
        this.release(runId);
        this.toast.error(extractErrorMessage(e) ?? 'tradeBot.operations.cancelFailed');
      },
    });
  }

  stopJob(id: string): void {
    this.aiJobs.stopJob(id);
    this.activeJobs.update((l) => l.filter((j) => j.id !== id));
  }

  private release(runId: string): void {
    this.cancelling.update((s) => {
      const next = new Set(s);
      next.delete(runId);
      return next;
    });
  }

  ngOnDestroy(): void {
    this.seq++;
    this.stop();
  }
}

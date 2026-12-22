import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, defer, identity, tap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import { retryReload } from '@core/notifications/retry-reload';
import { ToastService } from '@core/notifications/toast.service';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { OpsApiService } from '../api/ops-api.service';
import type { AiJob } from '../models/ai-job/ai-job.model';
import type { OpsOverview, OpsSection } from '../models/ops/ops.model';
import { AiJobsStore } from './ai-jobs.store';

/** Vận hành: làm mới theo sự kiện hoặc khi bấm nút; lỗi theo từng khối; huỷ run. */
@Injectable()
export class OperationsStore implements OnDestroy {
  private readonly api = inject(OpsApiService);
  private readonly jobsApi = inject(AiJobsApiService);
  private readonly aiJobs = inject(AiJobsStore);
  private readonly toast = inject(ToastService);
  private readonly events = inject(ResourceRefreshService);
  private sub: Subscription | null = null;
  private request: Subscription | null = null;
  private seq = 0;

  private readonly _overview = signal<OpsOverview | null>(null);
  readonly overview = this._overview.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  /** Lỗi cả trang (toàn bộ overview). */
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _activeJobs = signal<readonly AiJob[]>([]);
  readonly activeJobs = this._activeJobs.asReadonly();
  private readonly _cancelling = signal<ReadonlySet<string>>(new Set());
  readonly cancelling = this._cancelling.asReadonly();
  readonly updatedAt = computed(() => this.overview()?.updatedAt ?? null);
  readonly sectionErrors = computed(() => this.overview()?.sectionErrors ?? {});

  sectionError(section: OpsSection): string | null {
    return this.sectionErrors()[section] ?? null;
  }

  /** Tải ngay, sau đó tải lại mỗi khi có sự kiện ops. */
  start(): void {
    this.stop();
    this.sub = this.events.watch('ops').subscribe(() => this.refresh(true));
    this.refresh();
  }

  stop(): void {
    this.sub?.unsubscribe();
    this.sub = null;
  }

  /** `auto`: tải lại theo sự kiện, hỏng thì tự thử lại vì không có nhịp nào khác cứu. */
  refresh(auto = false): void {
    const seq = ++this.seq;
    this._isLoading.set(this.overview() === null);
    this.request?.unsubscribe();
    this.request = defer(() => this.api.getOverview())
      .pipe(
        tap({ error: (e: unknown) => this.fail(e) }),
        auto ? retryReload() : identity,
      )
      .subscribe({
        next: (o) => {
          if (seq !== this.seq) return;
          this._overview.set(o);
          this._error.set(null);
          this._isLoading.set(false);
        },
        error: () => undefined,
      });
    this.jobsApi.searchJobs({ status: 'RUNNING', size: 20 }).subscribe({ next: (p) => seq === this.seq && this._activeJobs.set(p.items), error: () => undefined });
  }

  private fail(e: unknown): void {
    this._error.set(extractErrorMessage(e) ?? 'tradeBot.operations.loadFailed');
    this._isLoading.set(false);
  }

  cancelRun(runId: string): void {
    this._cancelling.update((s) => new Set(s).add(runId));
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
    this._activeJobs.update((l) => l.filter((j) => j.id !== id));
  }

  private release(runId: string): void {
    this._cancelling.update((s) => {
      const next = new Set(s);
      next.delete(runId);
      return next;
    });
  }

  ngOnDestroy(): void {
    this.seq++;
    this.request?.unsubscribe();
    this.stop();
  }
}

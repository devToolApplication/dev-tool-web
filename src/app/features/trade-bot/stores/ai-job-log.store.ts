import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, Subscription, catchError, interval, switchMap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { toAiJobCall } from '../models/ai-job/ai-job.mapper';
import type { AiJob, AiJobCall } from '../models/ai-job/ai-job.model';
import { AI_JOB_ACTIVE } from '../models/status';

export const LOG_POLL_INTERVAL_MS = 5000;
export const RECENT_JOBS = 5;

interface AiJobEvent {
  readonly kind: 'STATUS' | 'CALL';
  readonly id: string;
  readonly call?: Record<string, unknown> | null;
}

/** Nhật ký một AI job: thông tin job, các lời gọi (phân trang, nối tiếp, không trùng `seq`) và job gần đây. */
@Injectable()
export class AiJobLogStore {
  private readonly api = inject(AiJobsApiService);
  private readonly realtime = inject(TRADE_BOT_REALTIME);

  private jobSeq = 0;
  private live: Subscription | null = null;
  private jobId: string | null = null;

  private readonly _job = signal<AiJob | null>(null);
  readonly job = this._job.asReadonly();
  private readonly _jobLoading = signal(false);
  readonly jobLoading = this._jobLoading.asReadonly();
  private readonly _jobError = signal<string | null>(null);
  readonly jobError = this._jobError.asReadonly();
  private readonly _calls = signal<readonly AiJobCall[]>([]);
  readonly calls = this._calls.asReadonly();
  private readonly _callsPage = signal({ page: 0, totalPages: 0 });
  readonly callsPage = this._callsPage.asReadonly();
  private readonly _callsLoading = signal(false);
  readonly callsLoading = this._callsLoading.asReadonly();
  private readonly _callsError = signal<string | null>(null);
  readonly callsError = this._callsError.asReadonly();
  private readonly _recent = signal<readonly AiJob[]>([]);
  readonly recent = this._recent.asReadonly();
  private readonly _stopping = signal(false);
  readonly stopping = this._stopping.asReadonly();

  readonly isActive: Signal<boolean> = computed(() => {
    const j = this.job();
    return !!j && AI_JOB_ACTIVE.includes(j.status);
  });
  readonly hasMoreCalls = computed(() => this.callsPage().page + 1 < this.callsPage().totalPages);
  readonly rejectedCount = computed(() => this.calls().filter((c) => c.rejectedCode !== null).length);

  private readonly reload$ = new Subject<string>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    // switchMap: sự kiện dồn dập thì chỉ giữ phản hồi mới nhất.
    this.reload$
      .pipe(switchMap((id) => this.api.getJob(id).pipe(catchError(() => EMPTY))), takeUntilDestroyed(destroyRef))
      .subscribe((job) => job.id === this.jobId && this._job.set(job));
    const poll = interval(LOG_POLL_INTERVAL_MS).subscribe(() => {
      if (this.realtime.fallback() && this.isActive() && this.jobId) {
        this.refreshJob();
        this.refreshCalls();
      }
    });
    destroyRef.onDestroy(() => {
      poll.unsubscribe();
      this.live?.unsubscribe();
    });
  }

  load(id: string): void {
    this.live?.unsubscribe();
    this.jobId = id;
    const seq = ++this.jobSeq;
    this._job.set(null);
    this._jobError.set(null);
    this._jobLoading.set(true);
    this._calls.set([]);
    this._callsPage.set({ page: 0, totalPages: 0 });
    this._callsError.set(null);
    this.api.getJob(id).subscribe({
      next: (j) => {
        if (seq !== this.jobSeq) return;
        this._job.set(j);
        this._jobLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.jobSeq) return;
        this._jobError.set(extractErrorMessage(e) ?? 'tradeBot.aiJobs.loadFailed');
        this._jobLoading.set(false);
      },
    });
    this.loadCallsPage(0);
    this.loadRecent(id);
    this.live = this.realtime.watch<AiJobEvent>(`/topic/ai-jobs.${id}`).subscribe((p) => this.onEvent(p));
  }

  /** Tải trang kế tiếp của nhật ký và nối vào cuối. */
  loadMoreCalls(): void {
    if (this.hasMoreCalls() && !this.callsLoading()) this.loadCallsPage(this.callsPage().page + 1);
  }

  reloadCalls(): void {
    this._calls.set([]);
    this.loadCallsPage(0);
  }

  stop(): void {
    const id = this.jobId;
    if (!id || this.stopping()) return;
    this._stopping.set(true);
    this.api.stopJob(id).subscribe({
      next: (j) => {
        this._job.set(j);
        this._stopping.set(false);
      },
      error: () => this._stopping.set(false),
    });
  }

  /** BE phát `{kind: STATUS | CALL, id, …, call}`, không kèm đủ job nên phải tải lại. */
  private onEvent(event: AiJobEvent): void {
    if (event.id !== this.jobId) return;
    if (event.kind === 'CALL' && event.call) this.mergeCalls([toAiJobCall(event.call)]);
    this.reload$.next(event.id);
  }

  private loadCallsPage(page: number): void {
    const id = this.jobId;
    if (!id) return;
    this._callsLoading.set(true);
    this._callsError.set(null);
    this.api.listCalls(id, page).subscribe({
      next: (p) => {
        if (id !== this.jobId) return;
        this.mergeCalls(p.items);
        this._callsPage.set({ page: p.page, totalPages: p.totalPages });
        this._callsLoading.set(false);
      },
      error: (e: unknown) => {
        if (id !== this.jobId) return;
        this._callsError.set(extractErrorMessage(e) ?? 'tradeBot.aiJobs.callsFailed');
        this._callsLoading.set(false);
      },
    });
  }

  /** Gộp lời gọi mới: bỏ `seq` đã có, giữ thứ tự theo `seq`. */
  private mergeCalls(incoming: readonly AiJobCall[]): void {
    this._calls.update((cur) => {
      const seen = new Set(cur.map((c) => c.seq));
      const add = incoming.filter((c) => !seen.has(c.seq));
      return add.length === 0 ? cur : [...cur, ...add].sort((a, b) => a.seq - b.seq);
    });
  }

  private refreshJob(): void {
    const id = this.jobId;
    if (id) this.api.getJob(id).subscribe({ next: (j) => id === this.jobId && this._job.set(j), error: () => undefined });
  }

  private refreshCalls(): void {
    const id = this.jobId;
    if (!id) return;
    for (let p = 0; p <= this.callsPage().page; p++) {
      this.api.listCalls(id, p).subscribe({ next: (r) => id === this.jobId && this.mergeCalls(r.items), error: () => undefined });
    }
  }

  private loadRecent(currentId: string): void {
    this.api.searchJobs({ size: RECENT_JOBS + 1 }).subscribe({
      next: (p) => this._recent.set(p.items.filter((j) => j.id !== currentId).slice(0, RECENT_JOBS)),
      error: () => undefined,
    });
  }
}

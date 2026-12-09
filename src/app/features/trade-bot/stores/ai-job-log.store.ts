import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { toAiJob, toAiJobCall } from '../models/ai-job/ai-job.mapper';
import type { AiJob, AiJobCall } from '../models/ai-job/ai-job.model';
import { AI_JOB_ACTIVE } from '../models/status';

export const LOG_POLL_INTERVAL_MS = 5000;
export const RECENT_JOBS = 5;

/** Nhật ký một AI job: thông tin job, các lời gọi (phân trang, nối tiếp, không trùng `seq`) và job gần đây. */
@Injectable()
export class AiJobLogStore {
  private readonly api = inject(AiJobsApiService);
  private readonly realtime = inject(TRADE_BOT_REALTIME);

  private jobSeq = 0;
  private live: Subscription | null = null;
  private jobId: string | null = null;

  readonly job = signal<AiJob | null>(null);
  readonly jobLoading = signal(false);
  readonly jobError = signal<string | null>(null);
  readonly calls = signal<readonly AiJobCall[]>([]);
  readonly callsPage = signal({ page: 0, totalPages: 0 });
  readonly callsLoading = signal(false);
  readonly callsError = signal<string | null>(null);
  readonly recent = signal<readonly AiJob[]>([]);
  readonly stopping = signal(false);

  readonly isActive: Signal<boolean> = computed(() => {
    const j = this.job();
    return !!j && AI_JOB_ACTIVE.includes(j.status);
  });
  readonly hasMoreCalls = computed(() => this.callsPage().page + 1 < this.callsPage().totalPages);
  readonly rejectedCount = computed(() => this.calls().filter((c) => c.rejectedCode !== null).length);

  constructor() {
    const destroyRef = inject(DestroyRef);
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
    this.job.set(null);
    this.jobError.set(null);
    this.jobLoading.set(true);
    this.calls.set([]);
    this.callsPage.set({ page: 0, totalPages: 0 });
    this.callsError.set(null);
    this.api.getJob(id).subscribe({
      next: (j) => {
        if (seq !== this.jobSeq) return;
        this.job.set(j);
        this.jobLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.jobSeq) return;
        this.jobError.set(extractErrorMessage(e) ?? 'tradeBot.aiJobs.loadFailed');
        this.jobLoading.set(false);
      },
    });
    this.loadCallsPage(0);
    this.loadRecent(id);
    this.live = this.realtime.watch<Record<string, unknown>>(`/topic/ai-jobs.${id}`).subscribe((p) => this.onEvent(p));
  }

  /** Tải trang kế tiếp của nhật ký và nối vào cuối. */
  loadMoreCalls(): void {
    if (this.hasMoreCalls() && !this.callsLoading()) this.loadCallsPage(this.callsPage().page + 1);
  }

  reloadCalls(): void {
    this.calls.set([]);
    this.loadCallsPage(0);
  }

  stop(): void {
    const id = this.jobId;
    if (!id || this.stopping()) return;
    this.stopping.set(true);
    this.api.stopJob(id).subscribe({
      next: (j) => {
        this.job.set(j);
        this.stopping.set(false);
      },
      error: () => this.stopping.set(false),
    });
  }

  private onEvent(p: Record<string, unknown>): void {
    if ('seq' in p) {
      this.mergeCalls([toAiJobCall(p)]);
      return;
    }
    const job = toAiJob(p);
    if (job.id === this.jobId) this.job.set(job);
  }

  private loadCallsPage(page: number): void {
    const id = this.jobId;
    if (!id) return;
    this.callsLoading.set(true);
    this.callsError.set(null);
    this.api.listCalls(id, page).subscribe({
      next: (p) => {
        if (id !== this.jobId) return;
        this.mergeCalls(p.items);
        this.callsPage.set({ page: p.page, totalPages: p.totalPages });
        this.callsLoading.set(false);
      },
      error: (e: unknown) => {
        if (id !== this.jobId) return;
        this.callsError.set(extractErrorMessage(e) ?? 'tradeBot.aiJobs.callsFailed');
        this.callsLoading.set(false);
      },
    });
  }

  /** Gộp lời gọi mới: bỏ `seq` đã có, giữ thứ tự theo `seq`. */
  private mergeCalls(incoming: readonly AiJobCall[]): void {
    this.calls.update((cur) => {
      const seen = new Set(cur.map((c) => c.seq));
      const add = incoming.filter((c) => !seen.has(c.seq));
      return add.length === 0 ? cur : [...cur, ...add].sort((a, b) => a.seq - b.seq);
    });
  }

  private refreshJob(): void {
    const id = this.jobId;
    if (id) this.api.getJob(id).subscribe({ next: (j) => id === this.jobId && this.job.set(j), error: () => undefined });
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
      next: (p) => this.recent.set(p.items.filter((j) => j.id !== currentId).slice(0, RECENT_JOBS)),
      error: () => undefined,
    });
  }
}

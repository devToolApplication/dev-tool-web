import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { Observable, Subject, interval } from 'rxjs';
import { MenuBadgeService } from '../../../app-shell/navigation/menu-badge.service';
import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { ToastService } from '@core/notifications/toast.service';
import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';
import { HttpErrorResponse } from '@angular/common/http';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { targetKey } from '../models/ai-job/ai-job-target';
import type { AiJobTarget } from '../models/ai-job/ai-job-target';
import type { AiJob } from '../models/ai-job/ai-job.model';
import { AI_JOB_ACTIVE } from '../models/status';
import type { AiJobType } from '../models/status';
import { TRADE_BOT_ROUTES } from '../trade-bot.constants';

export const POLL_INTERVAL_MS = 5000;
const isActive = (j: AiJob): boolean => AI_JOB_ACTIVE.includes(j.status);

/** Trạng thái AI job toàn app: một job đang chạy cho mỗi target, cập nhật qua STOMP, polling khi mất kết nối. */
@Injectable({ providedIn: 'root' })
export class AiJobsStore {
  private readonly api = inject(AiJobsApiService);
  private readonly realtime = inject(TRADE_BOT_REALTIME);
  private readonly toast = inject(ToastService);
  private readonly notifications = inject(NOTIFICATION_SOCKET, { optional: true });
  private readonly i18n = inject(I18nService);

  private readonly jobsById = signal<ReadonlyMap<string, AiJob>>(new Map());
  private readonly idByKey = signal<ReadonlyMap<string, string>>(new Map());
  private readonly starting = signal<ReadonlySet<string>>(new Set());
  private readonly finishedSubject = new Subject<AiJob>();

  readonly finished$: Observable<AiJob> = this.finishedSubject.asObservable();
  readonly runningCount: Signal<number> = computed(() => [...this.jobsById().values()].filter(isActive).length);

  constructor() {
    inject(MenuBadgeService).register('tradeBot.runningJobs', this.runningCount);
    const destroyRef = inject(DestroyRef);
    // BE chỉ phát tóm tắt (id, type, status, targetKey): tải lại job để có target, hạn mức và kết quả.
    const live = this.realtime.watch<{ id: string }>('/topic/ai-jobs').subscribe((p) => this.refresh(p.id));
    const poll = interval(POLL_INTERVAL_MS).subscribe(() => {
      if (!this.realtime.fallback()) return;
      for (const job of this.jobsById().values()) if (isActive(job)) this.refresh(job.id);
    });
    destroyRef.onDestroy(() => {
      live.unsubscribe();
      poll.unsubscribe();
    });
  }

  jobFor(key: string): Signal<AiJob | null> {
    return computed(() => {
      const id = this.idByKey().get(key);
      return id ? (this.jobsById().get(id) ?? null) : null;
    });
  }

  /** Job theo mã (đã được theo dõi); `null` nếu chưa tải. */
  jobById(id: string | null): Signal<AiJob | null> {
    return computed(() => (id ? (this.jobsById().get(id) ?? null) : null));
  }

  isStarting(key: string): Signal<boolean> {
    return computed(() => this.starting().has(key));
  }

  startJob(type: AiJobType, target: AiJobTarget, note?: string | null): void {
    const key = targetKey(type, target);
    const existing = this.jobFor(key)();
    if ((existing && isActive(existing)) || this.starting().has(key)) return;
    this.starting.update((s) => new Set(s).add(key));
    this.api.createJob({ type, target, note }).subscribe({
      next: (job) => {
        this.endStarting(key);
        this.apply(job, key);
      },
      error: (err: unknown) => {
        this.endStarting(key);
        const jobId = this.conflictJobId(err);
        if (jobId) {
          this.api.getJob(jobId).subscribe({ next: (job) => this.apply(job, key), error: () => undefined });
          return;
        }
        this.toast.error(extractErrorMessage(err) ?? 'tradeBot.aiJob.startFailed');
      },
    });
  }

  stopJob(id: string): void {
    this.api.stopJob(id).subscribe({
      next: (job) => this.apply(job),
      error: (err: unknown) => this.toast.error(extractErrorMessage(err) ?? 'tradeBot.aiJob.stopFailed'),
    });
  }

  /** Theo dõi job đã có (ví dụ mở từ danh sách) để cập nhật qua STOMP và polling. */
  trackJob(id: string): void {
    this.refresh(id);
  }

  private refresh(id: string): void {
    this.api.getJob(id).subscribe({ next: (job) => this.apply(job), error: () => undefined });
  }

  private conflictJobId(err: unknown): string | null {
    if (!(err instanceof HttpErrorResponse) || err.status !== 409 || extractErrorCode(err) !== 'AI_JOB_ALREADY_RUNNING') return null;
    const jobId = (err.error as { data?: { jobId?: unknown } } | null)?.data?.jobId;
    return typeof jobId === 'string' ? jobId : null;
  }

  private endStarting(key: string): void {
    this.starting.update((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    });
  }

  private apply(job: AiJob, forcedKey?: string): void {
    const previous = this.jobsById().get(job.id);
    // Phản hồi cũ về muộn không được kéo job đã kết thúc về trạng thái đang chạy.
    if (previous && !isActive(previous) && isActive(job)) return;
    this.jobsById.update((m) => new Map(m).set(job.id, job));
    const key = forcedKey ?? job.targetKey;
    if (key) this.idByKey.update((m) => new Map(m).set(key, job.id));
    if (previous && isActive(previous) && !isActive(job)) this.onFinished(job);
  }

  private onFinished(job: AiJob): void {
    this.finishedSubject.next(job);
    // Đang nối được với tool-mcrs thì chuông đã toast, không báo hai lần.
    if (this.notifications?.status() === 'connected') return;
    if (job.status === 'SUCCEEDED') {
      const link = job.resultLinks[0];
      this.toast.success(
        'tradeBot.aiJob.toast.succeeded',
        undefined,
        link ? { text: 'tradeBot.aiJob.toast.viewResult', url: this.resultUrl(job, link) } : undefined,
      );
    } else if (job.status === 'FAILED' || job.status === 'TIMED_OUT') {
      this.toast.error(job.errorMessage ?? 'tradeBot.aiJob.toast.failed', undefined, {
        text: 'tradeBot.aiJob.toast.viewLog',
        url: TRADE_BOT_ROUTES.aiJob(job.id),
      });
    }
  }

  private resultUrl(job: AiJob, link: { kind: string; ref: string }): string {
    const runId = typeof job.target['runId'] === 'string' ? (job.target['runId'] as string) : null;
    if (link.kind === 'REVIEW' && runId) return TRADE_BOT_ROUTES.run(runId, { tab: 'review' }).path;
    if (link.kind === 'THREAD') return TRADE_BOT_ROUTES.discussions;
    if (link.kind === 'COMPARISON') {
      const [ra, rb] = link.ref.split('|');
      if (ra && rb) return `${TRADE_BOT_ROUTES.compare(ra, rb).path}?a=${encodeURIComponent(ra)}&b=${encodeURIComponent(rb)}`;
    }
    if (link.kind === 'EXPERIMENT') return TRADE_BOT_ROUTES.experiment(link.ref);
    if (link.kind === 'RULE_DRAFT') return TRADE_BOT_ROUTES.rule(link.ref);
    return TRADE_BOT_ROUTES.aiJob(job.id);
  }
}

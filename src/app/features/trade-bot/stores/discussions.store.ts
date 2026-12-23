import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { ToastService } from '@core/notifications/toast.service';
import { extractErrorMessage } from '@core/http/error-message';
import { ThreadsApiService } from '../api/threads-api.service';
import type { Thread, ThreadCounts } from '../models/thread/thread.model';
import { DISCUSSIONS_PAGE_SIZE, toThreadGroups } from '../pages/discussions/discussions.vm';
import type { DiscussionCriteria } from '../pages/discussions/discussions.vm';
import { AiJobsStore } from './ai-jobs.store';
import { AwaitingThreadsService } from './awaiting-threads.service';

/** Hộp thảo luận toàn hệ thống: danh sách theo bộ lọc, nhóm theo setup trong trang hiện tại. */
@Injectable()
export class DiscussionsStore {
  private readonly api = inject(ThreadsApiService);
  private readonly badge = inject(AwaitingThreadsService);
  private seq = 0;
  private criteria: DiscussionCriteria | null = null;

  private readonly _threads = signal<readonly Thread[]>([]);
  readonly threads = this._threads.asReadonly();
  private readonly _counts = signal<ThreadCounts | null>(null);
  readonly counts = this._counts.asReadonly();
  private readonly _page = signal({ page: 0, size: DISCUSSIONS_PAGE_SIZE, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _hasLoaded = signal(false);
  readonly hasLoaded = this._hasLoaded.asReadonly();
  private readonly _isSaving = signal(false);
  readonly isSaving = this._isSaving.asReadonly();
  private readonly _stale = signal(false);
  /** Tải lại ngầm không được: đang hiện dữ liệu cũ. */
  readonly stale = this._stale.asReadonly();
  private readonly toast = inject(ToastService);
  private readonly _actionError = signal<string | null>(null);
  readonly actionError = this._actionError.asReadonly();

  /** Luồng mở bằng link trực tiếp nhưng không nằm trong trang hiện tại. */
  private readonly extra = signal<Thread | null>(null);

  readonly groups = computed(() => toThreadGroups(this.threads()));
  readonly awaitingCount = computed(() => this.counts()?.AWAITING_AI ?? 0);
  readonly isEmpty = computed(() => this.hasLoaded() && !this.isLoading() && !this.error() && this.threads().length === 0);

  constructor() {
    // AI trả lời xong thì danh sách và badge phải cập nhật.
    inject(AiJobsStore)
      .finished$.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((j) => {
        if (j.type === 'REPLY_THREADS') this.reload();
      });
  }

  /** `silent`: tải lại ngầm, giữ danh sách đang hiện. */
  loadPage(c: DiscussionCriteria, silent = false): void {
    this.criteria = c;
    const seq = ++this.seq;
    if (!silent) {
      this._isLoading.set(true);
      this._error.set(null);
    }
    this.loadCounts(c, seq);
    this.api.searchThreads({ status: c.status, setupCode: c.setupCode, runId: c.runId, days: c.days, page: c.page, size: c.size }).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this._threads.set(p.items);
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this._isLoading.set(false);
        this._hasLoaded.set(true);
        this._error.set(null);
        this._stale.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        if (silent) {
          this._isLoading.set(false);
          this._stale.set(true);
          return;
        }
        this._threads.set([]);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
    });
  }

  /** Số đếm cho chip lọc; lỗi thì giữ số cũ. Badge menu chỉ nhận số toàn hệ thống (không lọc). */
  private loadCounts(c: DiscussionCriteria, seq: number): void {
    this.api.getThreadCounts({ setupCode: c.setupCode, runId: c.runId, days: c.days }).subscribe({
      next: (counts) => {
        if (seq !== this.seq) return;
        this._counts.set(counts);
        if (counts && !c.setupCode && !c.runId && !c.days) this.badge.set(counts.AWAITING_AI);
      },
      error: () => undefined,
    });
  }

  /** Luồng theo id: ưu tiên bản trong danh sách (luôn mới nhất), nếu không thì bản tải riêng. */
  threadById(id: string | null): Thread | null {
    if (!id) return null;
    return this.threads().find((t) => t.id === id) ?? (this.extra()?.id === id ? this.extra() : null);
  }

  ensureThread(id: string): void {
    if (this.threadById(id) || this.extra()?.id === id) return;
    this.api.getThread(id).subscribe({ next: (t) => this.extra.set(t), error: () => undefined });
  }

  reload(): void {
    if (this.criteria) this.loadPage(this.criteria, this.hasLoaded() && !this.error());
  }

  reply(id: string, body: string): Observable<boolean> {
    return this.act(this.api.replyThread(id, body), (m) => this.toast.error(m));
  }

  resolve(id: string, conclusion: string): Observable<boolean> {
    return this.act(this.api.resolveThread(id, conclusion), (m) => this._actionError.set(m));
  }

  /** Chạy một thao tác ghi; thành công thì tải lại danh sách (trạng thái và số đếm đổi). */
  private act(call: Observable<Thread>, fail: (message: string) => void): Observable<boolean> {
    this._isSaving.set(true);
    this._actionError.set(null);
    return call.pipe(
      tap(() => {
        this._isSaving.set(false);
        this.reload();
      }),
      map(() => true),
      catchError((e: unknown) => {
        this._isSaving.set(false);
        fail(extractErrorMessage(e) ?? 'tradeBot.common.saveFailed');
        return of(false);
      }),
    );
  }
}

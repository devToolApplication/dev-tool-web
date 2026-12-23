import { Injectable, InjectionToken, Signal, WritableSignal, computed, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ToastService } from '@core/notifications/toast.service';
import { extractErrorMessage } from '@core/http/error-message';
import { ThreadsApiService } from '../api/threads-api.service';
import type { ThreadStatus } from '../models/status';
import type { Anchor, Thread, ThreadCounts } from '../models/thread/thread.model';
import { anchorKey, anchoredItemId } from '../utils/anchor';
import { clearDraft, loadDraft, saveDraft } from '../utils/comment-draft';
import { AiJobsStore } from './ai-jobs.store';
import { RunReportStore } from './run-report.store';

/** Nơi lưu nháp comment. Có thể thay trong test; `null` nếu trình duyệt chặn Storage. */
export const COMMENT_DRAFT_STORAGE = new InjectionToken<Storage | null>('COMMENT_DRAFT_STORAGE', {
  providedIn: 'root',
  factory: () => {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null;
    }
  },
});

export interface ComposerState {
  readonly open: boolean;
  readonly anchor: Anchor | null;
  readonly body: string;
}

export interface ThreadGroup {
  readonly key: string;
  readonly anchor: Anchor;
  readonly threads: readonly Thread[];
}

const CLOSED: ComposerState = { open: false, anchor: null, body: '' };
export const THREADS_PAGE_SIZE = 100;

@Injectable()
export class ThreadsStore {
  private readonly api = inject(ThreadsApiService);
  private readonly aiJobs = inject(AiJobsStore);
  private readonly storage = inject(COMMENT_DRAFT_STORAGE);
  /** Có ở trang báo cáo run; không có ở hộp thư thảo luận. */
  private readonly runStore = inject(RunReportStore, { optional: true });

  private readonly _threads = signal<readonly Thread[]>([]);
  readonly threads = this._threads.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _statusFilter = signal<ThreadStatus | null>(null);
  readonly statusFilter = this._statusFilter.asReadonly();
  private readonly _composer = signal<ComposerState>(CLOSED);
  readonly composer = this._composer.asReadonly();
  private readonly _isSaving = signal(false);
  readonly isSaving = this._isSaving.asReadonly();
  private readonly _actionError = signal<string | null>(null);
  readonly actionError = this._actionError.asReadonly();

  /** Đổi ý review đang chọn thì luồng đầu tiên gắn ý đó được chọn; chọn luồng trực tiếp vẫn ghi đè được (`set`). */
  readonly selectedThreadId: WritableSignal<string | null> = linkedSignal<string | null, string | null>({
    source: () => this.runStore?.selectedItemId() ?? null,
    computation: (itemId, previous) => {
      if (!itemId) return null;
      const list = this.threads();
      const keep = list.find((t) => t.id === previous?.value);
      if (keep && anchoredItemId(keep.anchor) === itemId) return keep.id;
      return list.find((t) => anchoredItemId(t.anchor) === itemId)?.id ?? null;
    },
  });

  readonly counts = computed<ThreadCounts>(() => {
    const c = { AWAITING_AI: 0, AI_REPLIED: 0, RESOLVED: 0 };
    for (const t of this.threads()) c[t.status]++;
    return c;
  });
  readonly visibleThreads = computed(() => {
    const f = this.statusFilter();
    return f ? this.threads().filter((t) => t.status === f) : this.threads();
  });
  readonly groups = computed<ThreadGroup[]>(() => {
    const map = new Map<string, Thread[]>();
    const anchors = new Map<string, Anchor>();
    for (const t of this.visibleThreads()) {
      const k = anchorKey(t.anchor);
      anchors.set(k, t.anchor);
      map.set(k, [...(map.get(k) ?? []), t]);
    }
    return [...map.entries()].map(([key, threads]) => ({ key, anchor: anchors.get(key) as Anchor, threads }));
  });
  readonly itemThreadCounts = computed<Record<string, number>>(() => {
    const out: Record<string, number> = {};
    for (const t of this.threads()) {
      const id = anchoredItemId(t.anchor);
      if (id) out[id] = (out[id] ?? 0) + 1;
    }
    return out;
  });
  readonly awaitingCount = computed(() => this.counts().AWAITING_AI);

  private readonly _stale = signal(false);
  /** Tải lại ngầm không được: đang hiện dữ liệu cũ. */
  readonly stale = this._stale.asReadonly();
  private readonly toast = inject(ToastService);
  private runId = '';
  private loadSeq = 0;

  constructor() {
    this.aiJobs.finished$.pipe(takeUntilDestroyed()).subscribe((j) => {
      if (j.type === 'REPLY_THREADS' && this.runId) this.loadForRun(this.runId);
    });
  }

  loadForRun(runId: string): void {
    // Cùng run đã có luồng thì tải lại ngầm, giữ danh sách đang hiện.
    const silent = runId === this.runId && this.threads().length > 0 && !this.error();
    this.runId = runId;
    const seq = ++this.loadSeq;
    if (!silent) {
      this._isLoading.set(true);
      this._error.set(null);
      this._stale.set(false);
    }
    this.api.searchThreads({ runId, size: THREADS_PAGE_SIZE }).subscribe({
      next: (p) => {
        if (seq !== this.loadSeq) return;
        this._threads.set(p.items);
        this._isLoading.set(false);
        this._stale.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.loadSeq) return;
        this._isLoading.set(false);
        if (silent) this._stale.set(true);
        else this._error.set(extractErrorMessage(e) ?? 'tradeBot.common.loadFailed');
      },
    });
  }

  threadsForItem(itemId: string): Signal<readonly Thread[]> {
    return computed(() => this.threads().filter((t) => anchoredItemId(t.anchor) === itemId));
  }

  setStatusFilter(s: ThreadStatus | null): void {
    this._statusFilter.set(s);
  }

  /** Chọn luồng; luồng gắn ý review thì ý đó cũng được chọn (hai chiều). */
  selectThread(id: string | null): void {
    this.selectedThreadId.set(id);
    const t = this.threads().find((x) => x.id === id);
    const item = t ? anchoredItemId(t.anchor) : null;
    if (item && this.runStore) this.runStore.selectReviewItem(item);
  }

  openComposer(anchor: Anchor): void {
    this._actionError.set(null);
    this._composer.set({ open: true, anchor, body: this.readDraft(anchor) ?? '' });
  }

  changeComposerAnchor(anchor: Anchor): void {
    const cur = this.composer();
    this._composer.set({ open: true, anchor, body: this.readDraft(anchor) ?? cur.body });
  }

  setComposerBody(body: string): void {
    this._composer.update((c) => ({ ...c, body }));
  }

  closeComposer(): void {
    this._composer.set(CLOSED);
  }

  /** "Lưu nháp": giữ nội dung trong Storage, không gửi. Trả false nếu Storage không dùng được. */
  saveDraftNow(): boolean {
    const c = this.composer();
    return !!c.anchor && !!this.storage && saveDraft(this.storage, this.runId, anchorKey(c.anchor), c.body);
  }

  submit(body: string): Observable<boolean> {
    const anchor = this.composer().anchor;
    const text = body.trim();
    if (!anchor || !text || !this.runId) return of(false);
    return this.run(this.api.createThread({ runId: this.runId, anchor, body: text }), (t) => {
      this._threads.update((l) => [t, ...l]);
      if (this.storage) clearDraft(this.storage, this.runId, anchorKey(anchor));
      this._composer.set(CLOSED);
      this.selectedThreadId.set(t.id);
    });
  }

  reply(id: string, body: string): Observable<boolean> {
    const text = body.trim();
    return text ? this.run(this.api.replyThread(id, text), (t) => this.replace(t), (m) => this.toast.error(m)) : of(false);
  }

  resolve(id: string, conclusion: string): Observable<boolean> {
    const text = conclusion.trim();
    return text ? this.run(this.api.resolveThread(id, text), (t) => this.replace(t)) : of(false);
  }

  reopen(id: string): Observable<boolean> {
    return this.run(this.api.reopenThread(id), (t) => this.replace(t), (m) => this.toast.error(m));
  }

  private replace(t: Thread): void {
    this._threads.update((l) => l.map((x) => (x.id === t.id ? t : x)));
  }

  private readDraft(anchor: Anchor): string | null {
    return this.storage && this.runId ? loadDraft(this.storage, this.runId, anchorKey(anchor)) : null;
  }

  private run(
    call: Observable<Thread>,
    apply: (t: Thread) => void,
    fail: (message: string) => void = (m) => this._actionError.set(m),
  ): Observable<boolean> {
    this._isSaving.set(true);
    this._actionError.set(null);
    return call.pipe(
      tap((t) => {
        apply(t);
        this._isSaving.set(false);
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

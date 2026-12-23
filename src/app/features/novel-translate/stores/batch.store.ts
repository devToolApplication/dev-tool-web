import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { BatchApiService, type QueuedResult } from '../api/batch-api.service';
import { isBatchActive, type BatchRow } from '../models/batch.model';

const POLL_MS = 5000;
const HIDDEN_KEY = 'nt-hidden-batches';
/** Chỉ cần nhớ các loạt gần đây. */
const HIDDEN_KEPT = 100;

const readHidden = (): readonly string[] => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

/** Các loạt dịch của một truyện; hỏi lại mỗi 5 giây khi còn việc. */
@Injectable()
export class BatchStore {
  private readonly api = inject(BatchApiService);
  private novelId = '';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private request: Subscription | null = null;
  private destroyed = false;

  private readonly _batches = signal<readonly BatchRow[]>([]);
  /** Loạt đã thấy đang chạy trong lần mở màn này: xong rồi vẫn hiện để xem lỗi. */
  private readonly watched = signal<ReadonlySet<string>>(new Set());
  private readonly hidden = signal(readHidden());
  /** Đang chạy, vừa xem chạy, hoặc loạt mới nhất còn chương cần xem (đóng màn rồi mở lại vẫn thấy). */
  readonly shown = computed(() => {
    const newest = new Map<string, string>();
    for (const b of this._batches()) if (!newest.has(b.kind)) newest.set(b.kind, b.batchId);
    return this._batches().filter(
      (b) =>
        isBatchActive(b) ||
        (!this.hidden().includes(b.batchId) &&
          (this.watched().has(b.batchId) || (b.counts.NEEDS_LOOK > 0 && newest.get(b.kind) === b.batchId))),
    );
  });

  private readonly _changes = signal(0);
  /** Đổi mỗi khi tiến độ đổi, để màn tải lại danh sách chương. */
  readonly changes: Signal<number> = this._changes.asReadonly();
  private readonly _busy = signal(false);
  readonly busy: Signal<boolean> = this._busy.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error: Signal<string | null> = this._error.asReadonly();
  private progress = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.stop();
    });
  }

  load(novelId: string): void {
    this.novelId = novelId;
    this.stop();
    this.request = this.api.list(novelId).subscribe({
      next: (batches) => this.accept(batches),
      // Lỗi tạm thời: giữ cái đang hiện và hỏi lại.
      error: () => {
        if (this.shown().some(isBatchActive)) this.schedule();
      },
    });
  }

  translate(chapterIds: readonly string[], retranslate: boolean, done: (result: QueuedResult) => void): void {
    this.start(this.api.translate(this.novelId, chapterIds, retranslate), done);
  }

  review(chapterIds: readonly string[], done: (result: QueuedResult) => void): void {
    this.start(this.api.review(this.novelId, chapterIds), done);
  }

  private start(request: Observable<QueuedResult>, done: (result: QueuedResult) => void): void {
    if (this._busy()) return;
    this._busy.set(true);
    this._error.set(null);
    request.subscribe({
      next: (result) => {
        this._busy.set(false);
        done(result);
        this.load(this.novelId);
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  hide(batchId: string): void {
    const next = [...this.hidden(), batchId].slice(-HIDDEN_KEPT);
    this.hidden.set(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      // Không lưu được thì chỉ ẩn trong lần mở này.
    }
  }

  cancel(batchId: string): void {
    this._error.set(null);
    this.api.cancel(this.novelId, batchId).subscribe({
      next: () => this.load(this.novelId),
      error: (e: unknown) => this.failed(e),
    });
  }

  private failed(error: unknown): void {
    this._busy.set(false);
    this._error.set(extractErrorMessage(error) ?? 'novelTranslate.batch.failed');
  }

  private accept(batches: readonly BatchRow[]): void {
    if (this.destroyed) return;
    const active = batches.filter(isBatchActive).map((b) => b.batchId);
    if (active.some((id) => !this.watched().has(id))) this.watched.update((s) => new Set([...s, ...active]));
    this._batches.set(batches);
    const progress = JSON.stringify(batches.map((b) => [b.batchId, b.counts, b.review?.pending]));
    if (this.progress && this.progress !== progress) this._changes.update((n) => n + 1);
    this.progress = progress;
    if (active.length) this.schedule();
  }

  private schedule(): void {
    this.stop();
    this.timer = setTimeout(() => this.load(this.novelId), POLL_MS);
  }

  private stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.request?.unsubscribe();
  }
}

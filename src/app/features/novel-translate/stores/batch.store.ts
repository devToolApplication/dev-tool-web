import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { BatchApiService, type QueuedResult } from '../api/batch-api.service';
import { isBatchActive, type BatchRow } from '../models/batch.model';

const POLL_MS = 5000;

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
  readonly shown = computed(() =>
    this._batches().filter((b) => isBatchActive(b) || this.watched().has(b.batchId)),
  );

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

import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { Subscription, firstValueFrom, tap } from 'rxjs';
import type { Observable } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import { TranslationPipelineApiService } from '../api/translation-pipeline-api.service';
import { isPipelineTerminal } from '../models/pipeline.model';
import type { PipelineStatus } from '../models/pipeline.model';
import { retryReload } from '@core/notifications/retry-reload';

/** Kích hoạt dịch một chương và theo dõi tiến trình pipeline bằng sự kiện từ tool-mcrs (không polling). */
@Injectable()
export class TranslationPipelineStore {
  private readonly api = inject(TranslationPipelineApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshes = inject(ResourceRefreshService);
  private watch: Subscription | null = null;
  private request: Subscription | null = null;
  private pipelineId: string | null = null;
  private readonly cancelRequests = new Map<string, Promise<void>>();
  private readonly stopRequests = new Map<string, Promise<{ dequeued: number; cancelled: number; failed: number }>>();

  private readonly _pipeline = signal<PipelineStatus | null>(null);
  readonly pipeline: Signal<PipelineStatus | null> = this._pipeline.asReadonly();
  private readonly _isTriggering = signal(false);
  readonly isTriggering: Signal<boolean> = this._isTriggering.asReadonly();
  private readonly _waitingActionChapterId = signal<string | null>(null);
  readonly waitingActionChapterId: Signal<string | null> =
    this._waitingActionChapterId.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error: Signal<string | null> = this._error.asReadonly();

  private readonly _queuedNotice = signal(false);
  /** Lần bấm cuối được xếp hàng, chưa chạy. */
  readonly queuedNotice: Signal<boolean> = this._queuedNotice.asReadonly();

  private readonly _finished = signal(0);
  /** Số pipeline đã chạy xong kể từ khi mở màn; đổi là lúc nên tải lại dữ liệu. */
  readonly finished: Signal<number> = this._finished.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopWatching();
      this.request?.unsubscribe();
    });
  }

  /** `confirm`: chấp nhận thay bản dịch đã được duyệt. */
  trigger(novelId: string, chapterId: string, confirm = false): void {
    if (this._isTriggering()) return;
    this._isTriggering.set(true);
    this._error.set(null);
    this._queuedNotice.set(false);
    this.api.translate(novelId, chapterId, confirm).subscribe({
      next: ({ pipelineId }) => {
        this._isTriggering.set(false);
        if (pipelineId) this.startWatching(pipelineId);
        else this._queuedNotice.set(true);
      },
      error: (e: unknown) => {
        this._isTriggering.set(false);
        this._error.set(extractErrorMessage(e) ?? 'novelTranslate.pipeline.triggerFailed');
      },
    });
  }

  retryWaiting(novelId: string, chapterId: string): Promise<void> {
    return this.runWaitingAction(chapterId, () => this.api.retryWaiting(novelId, chapterId));
  }

  stopWaiting(novelId: string, chapterId: string): Promise<void> {
    return this.runWaitingAction(chapterId, () => this.api.stopWaiting(novelId, chapterId));
  }

  cancelRun(novelId: string, runId: string): Promise<void> {
    const key = JSON.stringify([novelId, runId]);
    const pending = this.cancelRequests.get(key);
    if (pending) return pending;

    const request = firstValueFrom(this.api.cancelRun(novelId, runId)).finally(() => {
      this.cancelRequests.delete(key);
    });
    this.cancelRequests.set(key, request);
    return request;
  }

  stopNovel(novelId: string): Promise<{ dequeued: number; cancelled: number; failed: number }> {
    const pending = this.stopRequests.get(novelId);
    if (pending) return pending;

    const request = firstValueFrom(this.api.stopNovel(novelId)).finally(() => {
      this.stopRequests.delete(novelId);
    });
    this.stopRequests.set(novelId, request);
    return request;
  }

  /** Người dùng tự tải lại khi không nhận được sự kiện. */
  refreshNow(): void {
    this.read(true);
  }

  stopWatching(): void {
    this.watch?.unsubscribe();
    this.watch = null;
  }

  private async runWaitingAction(chapterId: string, action: () => Observable<void>): Promise<void> {
    if (this._waitingActionChapterId()) return;

    this._waitingActionChapterId.set(chapterId);
    this._error.set(null);
    try {
      await firstValueFrom(action());
      this._finished.update((count) => count + 1);
    } finally {
      this._waitingActionChapterId.set(null);
    }
  }

  private startWatching(pipelineId: string): void {
    this.stopWatching();
    this.pipelineId = pipelineId;
    // Đăng ký trước lần đọc đầu để không lỡ sự kiện đến giữa chừng.
    this.watch = this.refreshes
      .watch('translation.pipeline', () => pipelineId)
      .subscribe((events) => {
        if (events.some((event) => event.type === 'translation.pipeline.finished')) {
          this.finish();
          this.read(false);
          return;
        }
        // Lô rỗng = vừa nối lại: có thể đã lỡ sự kiện kết thúc.
        // Lô `changed` thì không: giữa hai bước có lúc mọi job đều xong mà job kế chưa được tạo.
        this.read(events.length === 0);
      });
    this.read(false);
  }

  private read(finishIfTerminal: boolean): void {
    if (!this.pipelineId) return;
    this.request?.unsubscribe();
    const failed = (e: unknown) =>
      this._error.set(extractErrorMessage(e) ?? 'novelTranslate.pipeline.statusFailed');
    // Lỗi hiện ngay, còn việc thử lại chạy phía sau.
    this.request = this.api.getStatus(this.pipelineId).pipe(tap({ error: failed }), retryReload()).subscribe({
      next: (status) => {
        this._pipeline.set(status);
        this._error.set(null);
        if (finishIfTerminal && this.watch && isPipelineTerminal(status)) this.finish();
      },
      error: () => undefined,
    });
  }

  private finish(): void {
    if (!this.watch) return;
    this.stopWatching();
    this._finished.update((n) => n + 1);
  }
}

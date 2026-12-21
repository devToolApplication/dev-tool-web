import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { TranslationPipelineApiService } from '../api/translation-pipeline-api.service';
import { isPipelineTerminal } from '../models/pipeline.model';
import type { PipelineStatus } from '../models/pipeline.model';

export const POLL_INTERVAL_MS = 2000;

/** Kích hoạt dịch một chương và theo dõi tiến trình pipeline, dừng poll khi mọi job đã kết thúc. */
@Injectable()
export class TranslationPipelineStore {
  private readonly api = inject(TranslationPipelineApiService);
  private readonly destroyRef = inject(DestroyRef);
  private poll: Subscription | null = null;

  private readonly _pipeline = signal<PipelineStatus | null>(null);
  readonly pipeline: Signal<PipelineStatus | null> = this._pipeline.asReadonly();
  private readonly _isTriggering = signal(false);
  readonly isTriggering: Signal<boolean> = this._isTriggering.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error: Signal<string | null> = this._error.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.stopPolling());
  }

  trigger(novelId: string, chapterId: string): void {
    if (this._isTriggering()) return;
    this._isTriggering.set(true);
    this._error.set(null);
    this.api.translate(novelId, chapterId).subscribe({
      next: ({ pipelineId }) => {
        this._isTriggering.set(false);
        this.startPolling(pipelineId);
      },
      error: (e: unknown) => {
        this._isTriggering.set(false);
        this._error.set(extractErrorMessage(e) ?? 'novelTranslate.pipeline.triggerFailed');
      },
    });
  }

  stopPolling(): void {
    this.poll?.unsubscribe();
    this.poll = null;
  }

  private startPolling(pipelineId: string): void {
    this.stopPolling();
    this.refresh(pipelineId);
    this.poll = interval(POLL_INTERVAL_MS).subscribe(() => this.refresh(pipelineId));
  }

  private refresh(pipelineId: string): void {
    this.api.getStatus(pipelineId).subscribe({
      next: (status) => {
        this._pipeline.set(status);
        if (isPipelineTerminal(status)) this.stopPolling();
      },
      error: (e: unknown) => {
        this._error.set(extractErrorMessage(e) ?? 'novelTranslate.pipeline.statusFailed');
        this.stopPolling();
      },
    });
  }
}

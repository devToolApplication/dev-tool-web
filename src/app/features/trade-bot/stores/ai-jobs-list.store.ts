import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import type { AiJob, AiJobSearchCriteria } from '../models/ai-job/ai-job.model';

/** Danh sách AI job phân trang theo bộ lọc (loại, trạng thái, khoảng ngày). */
@Injectable()
export class AiJobsListStore {
  private readonly api = inject(AiJobsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private seq = 0;

  private readonly _rows = signal<readonly AiJob[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: 10, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _hasLoaded = signal(false);
  readonly hasLoaded = this._hasLoaded.asReadonly();
  readonly isEmpty = computed(() => this.hasLoaded() && !this.isLoading() && !this.error() && this.rows().length === 0);

  loadPage(c: AiJobSearchCriteria): void {
    const seq = ++this.seq;
    this._isLoading.set(true);
    this._error.set(null);
    this.api.searchJobs(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this._rows.set(p.items);
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this._rows.set([]);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.aiJobs.loadFailed');
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
    });
  }
}

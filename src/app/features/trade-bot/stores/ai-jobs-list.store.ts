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

  readonly rows = signal<readonly AiJob[]>([]);
  readonly page = signal({ page: 0, size: 10, totalElements: 0 });
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hasLoaded = signal(false);
  readonly isEmpty = computed(() => this.hasLoaded() && !this.isLoading() && !this.error() && this.rows().length === 0);

  loadPage(c: AiJobSearchCriteria): void {
    const seq = ++this.seq;
    this.isLoading.set(true);
    this.error.set(null);
    this.api.searchJobs(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this.rows.set(p.items);
        this.page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this.rows.set([]);
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.aiJobs.loadFailed');
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
    });
  }
}

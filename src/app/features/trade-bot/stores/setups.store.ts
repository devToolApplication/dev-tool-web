import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { SetupsApiService } from '../api/setups-api.service';
import type { SetupCounts, SetupRow, SetupSearchCriteria } from '../models/setup/setup.model';

@Injectable()
export class SetupsStore {
  private readonly api = inject(SetupsApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly rowsState = signal<readonly SetupRow[]>([]);
  private readonly countsState = signal<SetupCounts | null>(null);
  private readonly pageState = signal({ page: 0, size: 10, totalElements: 0 });
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private readonly loadedOnce = signal(false);
  private requestSeq = 0;

  readonly rows = this.rowsState.asReadonly();
  readonly counts = this.countsState.asReadonly();
  readonly page = this.pageState.asReadonly();
  readonly isLoading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly hasLoaded = this.loadedOnce.asReadonly();
  readonly isEmpty = computed(() => this.loadedOnce() && !this.loadingState() && !this.errorState() && this.rowsState().length === 0);

  loadPage(criteria: SetupSearchCriteria): void {
    const seq = ++this.requestSeq;
    this.loadingState.set(true);
    this.errorState.set(null);
    this.loadCounts(seq);
    this.api.searchSetups(criteria).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (page) => {
        if (seq !== this.requestSeq) return;
        this.rowsState.set(page.items);
        this.pageState.set({ page: page.page, size: page.size, totalElements: page.totalElements });
        this.loadingState.set(false);
        this.loadedOnce.set(true);
      },
      error: (err: unknown) => {
        if (seq !== this.requestSeq) return;
        if (extractErrorMessage(err) === null) console.error('[trade-bot] searchSetups failed', err);
        this.rowsState.set([]);
        this.errorState.set(extractErrorMessage(err) ?? 'tradeBot.common.loadFailed');
        this.loadingState.set(false);
        this.loadedOnce.set(true);
      },
    });
  }

  /** Số liệu toàn bộ setup; lỗi thì giữ số cũ vì danh sách vẫn dùng được. */
  private loadCounts(seq: number): void {
    this.api.getSetupCounts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (counts) => {
        if (seq === this.requestSeq) this.countsState.set(counts);
      },
      error: () => undefined,
    });
  }
}

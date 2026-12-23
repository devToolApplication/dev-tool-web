import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { SetupsApiService } from '../api/setups-api.service';
import type { SetupCounts, SetupRow, SetupSearchCriteria } from '../models/setup/setup.model';

/** Chỉ đếm được khi đang xem toàn bộ (không lọc, mọi dòng nằm trong trang này). */
function countSetups(c: SetupSearchCriteria, rows: readonly SetupRow[], total: number): SetupCounts | null {
  if (c.status || c.verdict || c.side || c.awaitingAi || c.q || rows.length !== total) return null;
  const sum = (f: (r: SetupRow) => number) => rows.reduce((a, r) => a + f(r), 0);
  return {
    total,
    approved: rows.filter((r) => r.approvedVersion !== null).length,
    latestPass: rows.filter((r) => r.latestRun?.pass === true).length,
    live30Signals: sum((r) => r.live30d?.signals ?? 0),
    live30R: sum((r) => r.live30d?.totalR ?? 0),
    awaitingAiThreads: sum((r) => r.threadsAwaitingAi),
  };
}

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
    this.api.searchSetups(criteria).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (page) => {
        if (seq !== this.requestSeq) return;
        this.rowsState.set(page.items);
        this.countsState.update((last) => page.counts ?? countSetups(criteria, page.items, page.totalElements) ?? last);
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
}

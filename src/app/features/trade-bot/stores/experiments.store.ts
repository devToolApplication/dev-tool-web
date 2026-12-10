import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, catchError } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ExperimentsApiService } from '../api/experiments-api.service';
import type { Experiment, ExperimentDetail, ExperimentSearchCriteria, LeaderboardRow } from '../models/experiment/experiment.model';

/** Phiên thử nghiệm: danh sách phân trang, chi tiết kèm bảng xếp hạng. */
@Injectable()
export class ExperimentsStore {
  private readonly api = inject(ExperimentsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private listSeq = 0;
  private detailSeq = 0;

  readonly rows = signal<readonly Experiment[]>([]);
  readonly page = signal({ page: 0, size: 10, totalElements: 0 });
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hasLoaded = signal(false);

  readonly detail = signal<ExperimentDetail | null>(null);
  readonly leaderboard = signal<readonly LeaderboardRow[]>([]);
  readonly leaderboardError = signal<string | null>(null);
  readonly detailLoading = signal(false);
  readonly detailError = signal<string | null>(null);

  loadList(c: ExperimentSearchCriteria): void {
    const seq = ++this.listSeq;
    this.isLoading.set(true);
    this.error.set(null);
    this.api.searchExperiments(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.listSeq) return;
        this.rows.set(p.items);
        this.page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
      error: (e: unknown) => {
        if (seq !== this.listSeq) return;
        this.rows.set([]);
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.experiments.loadFailed');
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
    });
  }

  /** Tải chi tiết; lỗi riêng bảng xếp hạng không làm mất cả trang. */
  loadDetail(id: string): void {
    const seq = ++this.detailSeq;
    this.detailLoading.set(true);
    this.detailError.set(null);
    this.leaderboardError.set(null);
    forkJoin({
      detail: this.api.getExperiment(id),
      board: this.api.getLeaderboard(id, { sort: 'calmar', limit: 20 }).pipe(
        catchError((e: unknown) => {
          this.leaderboardError.set(extractErrorMessage(e) ?? 'tradeBot.experiments.leaderboardFailed');
          return of([] as LeaderboardRow[]);
        }),
      ),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ detail, board }) => {
        if (seq !== this.detailSeq) return;
        this.detail.set(detail);
        this.leaderboard.set(board);
        this.detailLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.detailSeq) return;
        this.detail.set(null);
        this.detailError.set(extractErrorMessage(e) ?? 'tradeBot.experiments.detailFailed');
        this.detailLoading.set(false);
      },
    });
  }
}

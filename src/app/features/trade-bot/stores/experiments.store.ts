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

  private readonly _rows = signal<readonly Experiment[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: 10, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _hasLoaded = signal(false);
  readonly hasLoaded = this._hasLoaded.asReadonly();

  private readonly _detail = signal<ExperimentDetail | null>(null);
  readonly detail = this._detail.asReadonly();
  private readonly _leaderboard = signal<readonly LeaderboardRow[]>([]);
  readonly leaderboard = this._leaderboard.asReadonly();
  private readonly _leaderboardError = signal<string | null>(null);
  readonly leaderboardError = this._leaderboardError.asReadonly();
  private readonly _detailLoading = signal(false);
  readonly detailLoading = this._detailLoading.asReadonly();
  private readonly _detailError = signal<string | null>(null);
  readonly detailError = this._detailError.asReadonly();

  loadList(c: ExperimentSearchCriteria): void {
    const seq = ++this.listSeq;
    this._isLoading.set(true);
    this._error.set(null);
    this.api.searchExperiments(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.listSeq) return;
        this._rows.set(p.items);
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
      error: (e: unknown) => {
        if (seq !== this.listSeq) return;
        this._rows.set([]);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.experiments.loadFailed');
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
    });
  }

  /** Tải chi tiết; lỗi riêng bảng xếp hạng không làm mất cả trang. */
  loadDetail(id: string): void {
    const seq = ++this.detailSeq;
    this._detailLoading.set(true);
    this._detailError.set(null);
    this._leaderboardError.set(null);
    forkJoin({
      detail: this.api.getExperiment(id),
      board: this.api.getLeaderboard(id, { sort: 'calmar', limit: 20 }).pipe(
        catchError((e: unknown) => {
          this._leaderboardError.set(extractErrorMessage(e) ?? 'tradeBot.experiments.leaderboardFailed');
          return of([] as LeaderboardRow[]);
        }),
      ),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ detail, board }) => {
        if (seq !== this.detailSeq) return;
        this._detail.set(detail);
        this._leaderboard.set(board);
        this._detailLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.detailSeq) return;
        this._detail.set(null);
        this._detailError.set(extractErrorMessage(e) ?? 'tradeBot.experiments.detailFailed');
        this._detailLoading.set(false);
      },
    });
  }
}

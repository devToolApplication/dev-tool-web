import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, forkJoin, of, switchMap, catchError } from 'rxjs';
import type { Observable } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ReviewsApiService } from '../api/reviews-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { SetupsApiService } from '../api/setups-api.service';
import type { Review } from '../models/review/review.model';
import type { Run } from '../models/run/run.model';
import { toCompareMetrics, toParamDiffRows } from '../pages/run-compare/run-compare.vm';
import { AiJobsStore } from './ai-jobs.store';

export interface CompareSide {
  readonly run: Run;
  readonly spec: Record<string, unknown> | null;
  readonly review: Review | null;
}

/** So sánh hai lần chạy: tải run, spec phiên bản, review mới nhất và nhận xét so sánh của AI. */
@Injectable()
export class CompareStore {
  private readonly destroyRef = inject(DestroyRef);
  private readonly runs = inject(RunsApiService);
  private readonly setups = inject(SetupsApiService);
  private readonly reviews = inject(ReviewsApiService);
  private readonly jobs = inject(AiJobsStore);
  private seq = 0;
  private ids: { a: string; b: string } | null = null;

  private readonly _a = signal<CompareSide | null>(null);
  readonly a = this._a.asReadonly();
  private readonly _b = signal<CompareSide | null>(null);
  readonly b = this._b.asReadonly();
  private readonly _comparison = signal<string | null>(null);
  readonly comparison = this._comparison.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  /** true khi thiếu `a` hoặc `b` trên query. */
  private readonly _missing = signal(false);
  readonly missing = this._missing.asReadonly();

  readonly metrics = computed(() => toCompareMetrics(this.a()?.run ?? null, this.b()?.run ?? null));
  readonly paramRows = computed(() => toParamDiffRows(this.a()?.spec ?? null, this.b()?.spec ?? null));
  readonly changedCount = computed(() => this.paramRows().filter((r) => r.changed).length);

  constructor() {
    this.jobs.finished$
      .pipe(
        filter((j) => j.type === 'COMPARE_RUNS' && j.status === 'SUCCEEDED' && !!this.ids && j.target.runA === this.ids.a && j.target.runB === this.ids.b),
        switchMap((j) => this.runs.getComparison(String(j.target.runA), String(j.target.runB)).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((c) => this._comparison.set(c?.markdown ?? null));
  }

  load(a: string | null, b: string | null): void {
    const seq = ++this.seq;
    this._error.set(null);
    if (!a || !b) {
      this._missing.set(true);
      this.ids = null;
      this._a.set(null);
      this._b.set(null);
      this._comparison.set(null);
      return;
    }
    this._missing.set(false);
    this.ids = { a, b };
    this._isLoading.set(true);
    forkJoin({ a: this.loadSide(a), b: this.loadSide(b), comparison: this.runs.getComparison(a, b).pipe(catchError(() => of(null))) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this._a.set(r.a);
        this._b.set(r.b);
        this._comparison.set(r.comparison?.markdown ?? null);
        this._isLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.compare.loadFailed');
        this._isLoading.set(false);
      },
    });
  }

  /** Một bên so sánh: run, spec của phiên bản, review mới nhất (spec/review lỗi thì bỏ qua). */
  private loadSide(id: string): Observable<CompareSide> {
    return this.runs.getRun(id).pipe(
      switchMap((run) =>
        forkJoin({
          spec: this.setups.getVersion(run.setupCode, run.version).pipe(
            switchMap((d) => of(d.spec)),
            catchError(() => of(null)),
          ),
          review: this.reviews.listReviews(id).pipe(
            switchMap((list) => of(list[0] ?? null)),
            catchError(() => of(null)),
          ),
        }).pipe(switchMap((x) => of<CompareSide>({ run, ...x }))),
      ),
    );
  }
}

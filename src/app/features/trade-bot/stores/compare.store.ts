import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, forkJoin, of, switchMap, catchError } from 'rxjs';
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
  private readonly runs = inject(RunsApiService);
  private readonly setups = inject(SetupsApiService);
  private readonly reviews = inject(ReviewsApiService);
  private readonly jobs = inject(AiJobsStore);
  private seq = 0;
  private ids: { a: string; b: string } | null = null;

  readonly a = signal<CompareSide | null>(null);
  readonly b = signal<CompareSide | null>(null);
  readonly comparison = signal<string | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  /** true khi thiếu `a` hoặc `b` trên query. */
  readonly missing = signal(false);

  readonly metrics = computed(() => toCompareMetrics(this.a()?.run ?? null, this.b()?.run ?? null));
  readonly paramRows = computed(() => toParamDiffRows(this.a()?.spec ?? null, this.b()?.spec ?? null));
  readonly changedCount = computed(() => this.paramRows().filter((r) => r.changed).length);

  constructor() {
    this.jobs.finished$
      .pipe(
        filter((j) => j.type === 'COMPARE_RUNS' && j.status === 'SUCCEEDED' && !!this.ids && j.target['runA'] === this.ids.a && j.target['runB'] === this.ids.b),
        switchMap((j) => this.runs.getComparison(String(j.target['runA']), String(j.target['runB'])).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((c) => this.comparison.set(c?.markdown ?? null));
  }

  load(a: string | null, b: string | null): void {
    const seq = ++this.seq;
    this.error.set(null);
    if (!a || !b) {
      this.missing.set(true);
      this.ids = null;
      this.a.set(null);
      this.b.set(null);
      this.comparison.set(null);
      return;
    }
    this.missing.set(false);
    this.ids = { a, b };
    this.isLoading.set(true);
    const side = (id: string) =>
      this.runs.getRun(id).pipe(
        switchMap((run) =>
          forkJoin({
            spec: this.setups.getVersion(run.setupCode, run.version).pipe(
              switchMap((d) => of((d as { spec?: Record<string, unknown> }).spec ?? null)),
              catchError(() => of(null)),
            ),
            review: this.reviews.listReviews(id).pipe(
              switchMap((list) => of(list[0] ?? null)),
              catchError(() => of(null)),
            ),
          }).pipe(switchMap((x) => of<CompareSide>({ run, ...x }))),
        ),
      );
    forkJoin({ a: side(a), b: side(b), comparison: this.runs.getComparison(a, b).pipe(catchError(() => of(null))) }).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this.a.set(r.a);
        this.b.set(r.b);
        this.comparison.set(r.comparison?.markdown ?? null);
        this.isLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.compare.loadFailed');
        this.isLoading.set(false);
      },
    });
  }
}

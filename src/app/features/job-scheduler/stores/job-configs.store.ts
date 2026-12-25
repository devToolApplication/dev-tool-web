import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { JobConfigsApiService } from '../api/job-configs-api.service';
import type { JobConfigRow, JobConfigSearchCriteria } from '../models/job-config.model';

const DEFAULT_CRITERIA: JobConfigSearchCriteria = { page: 0, size: 10 };

@Injectable()
export class JobConfigsStore {
  private readonly api = inject(JobConfigsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private seq = 0;
  private criteria = DEFAULT_CRITERIA;

  private readonly _rows = signal<readonly JobConfigRow[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: 10, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _pending = signal<ReadonlySet<string>>(new Set());
  readonly pending = this._pending.asReadonly();
  readonly enabledCount = computed(() => this._rows().filter((row) => row.enabled).length);

  load(criteria: JobConfigSearchCriteria = this.criteria): void {
    this.criteria = criteria;
    const requestId = ++this.seq;
    this._loading.set(true);
    this._error.set(null);
    this.api
      .search(criteria)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (requestId !== this.seq) return;
          this._rows.set(result.items);
          this._page.set({
            page: result.page,
            size: result.size,
            totalElements: result.totalElements,
          });
          this._loading.set(false);
        },
        error: (error: unknown) => {
          if (requestId !== this.seq) return;
          this._error.set(
            extractErrorMessage(error) ?? this.i18n.t('jobScheduler.jobs.loadFailed'),
          );
          this._loading.set(false);
        },
      });
  }

  toggle(row: JobConfigRow): void {
    if (this.pending().has(row.code)) return;
    this.setPending(row.code, true);
    this.api
      .setEnabled(row.code, !row.enabled)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.setPending(row.code, false);
          this.load();
        },
        error: (error: unknown) => {
          this.setPending(row.code, false);
          this.toast.error(
            extractErrorMessage(error) ?? this.i18n.t('jobScheduler.jobs.updateFailed'),
          );
        },
      });
  }

  run(code: string): void {
    if (this.pending().has(code)) return;
    this.setPending(code, true);
    this.api
      .runNow(code)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.setPending(code, false);
          this.toast.success(this.i18n.t('jobScheduler.jobs.runQueued'));
          this.load();
        },
        error: (error: unknown) => {
          this.setPending(code, false);
          this.toast.error(
            extractErrorMessage(error) ?? this.i18n.t('jobScheduler.jobs.runFailed'),
          );
        },
      });
  }

  remove(code: string): Promise<boolean> {
    if (this.pending().has(code)) return Promise.resolve(false);
    this.setPending(code, true);
    return new Promise((resolve) =>
      this.api
        .remove(code)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.setPending(code, false);
            this.toast.success(this.i18n.t('jobScheduler.jobs.deleted'));
            this.load();
            resolve(true);
          },
          error: (error: unknown) => {
            this.setPending(code, false);
            this.toast.error(
              extractErrorMessage(error) ?? this.i18n.t('jobScheduler.jobs.deleteFailed'),
            );
            resolve(false);
          },
        }),
    );
  }

  private setPending(code: string, value: boolean): void {
    this._pending.update((current) => {
      const next = new Set(current);
      if (value) next.add(code);
      else next.delete(code);
      return next;
    });
  }
}

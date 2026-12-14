import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { I18nService } from '@core/i18n/i18n.service';
import { extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { ServiceTargetsApiService } from '../api/service-targets-api.service';
import type { ServiceCheckResult, ServiceTargetRow, ServiceTargetSearchCriteria } from '../models/service-target.model';

export type ServiceCheckState = { readonly state: 'checking' } | { readonly state: 'done'; readonly result: ServiceCheckResult };

const DEFAULT_SIZE = 10;

/** Danh mục service: danh sách phân trang, kiểm tra kết nối (giữ trong phiên theo `code`) và xóa. */
@Injectable()
export class ServiceTargetsStore {
  private readonly api = inject(ServiceTargetsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private seq = 0;
  private criteria: ServiceTargetSearchCriteria = { page: 0, size: DEFAULT_SIZE };

  private readonly _rows = signal<readonly ServiceTargetRow[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: DEFAULT_SIZE, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _checks = signal<Readonly<Record<string, ServiceCheckState>>>({});
  readonly checks = this._checks.asReadonly();
  private readonly _removing = signal<ReadonlySet<string>>(new Set());
  readonly removing = this._removing.asReadonly();

  readonly enabledCount = computed(() => this._rows().filter((r) => r.enabled).length);
  readonly issueCount = computed(() => Object.values(this._checks()).filter((c) => c.state === 'done' && !c.result.ok).length);

  load(c: ServiceTargetSearchCriteria = this.criteria): void {
    this.criteria = c;
    const seq = ++this.seq;
    this._loading.set(true);
    this._error.set(null);
    this.api.search(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this._rows.set(p.items);
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this._loading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this._rows.set([]);
        this._error.set(extractErrorMessage(e) ?? 'jobScheduler.services.loadFailed');
        this._loading.set(false);
      },
    });
  }

  check(code: string): void {
    this.setCheck(code, { state: 'checking' });
    this.api.check(code).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => this.setCheck(code, { state: 'done', result }),
      error: (e: unknown) =>
        this.setCheck(code, {
          state: 'done',
          result: { ok: false, status: null, latencyMs: 0, error: extractErrorMessage(e) ?? this.i18n.t('jobScheduler.services.checkFailed') },
        }),
    });
  }

  /** Trả `true` khi đã xóa. Lỗi (ví dụ 409 còn job dùng) chỉ báo bằng toast, `rows` giữ nguyên. */
  remove(code: string): Promise<boolean> {
    this.setRemoving(code, true);
    return new Promise<boolean>((resolve) => {
      this.api.remove(code).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.setRemoving(code, false);
          this._checks.update(({ [code]: _gone, ...rest }) => rest);
          this.toast.success(this.i18n.t('jobScheduler.services.deleted'));
          this.load();
          resolve(true);
        },
        error: (e: unknown) => {
          this.setRemoving(code, false);
          this.toast.error(extractErrorMessage(e) ?? this.i18n.t('jobScheduler.services.deleteFailed'));
          resolve(false);
        },
      });
    });
  }

  private setCheck(code: string, state: ServiceCheckState): void {
    this._checks.update((c) => ({ ...c, [code]: state }));
  }

  private setRemoving(code: string, on: boolean): void {
    this._removing.update((s) => {
      const next = new Set(s);
      if (on) next.add(code);
      else next.delete(code);
      return next;
    });
  }
}

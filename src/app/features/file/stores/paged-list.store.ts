import { DestroyRef, Directive, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import type { Observable } from 'rxjs';
import type { Page } from '@core/http/base-response.model';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { FILE_PAGE_SIZE } from '../file.constants';
import { fileErrorMessage } from '../file-error';

export interface PageCriteria {
  readonly page: number;
  readonly size: number;
}

/** Phần chung của ba danh sách: tải trang, giữ lỗi tải, chạy thao tác ghi và báo bằng toast. */
@Directive()
export abstract class PagedListStore<T, C extends PageCriteria> {
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private seq = 0;
  private last: C | null = null;

  private readonly _rows = signal<readonly T[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: FILE_PAGE_SIZE, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  protected abstract search(criteria: C): Observable<Page<T>>;
  /** key i18n khi BE không trả thông báo. */
  protected abstract readonly loadFailedKey: string;

  load(criteria: C | null = this.last): void {
    if (!criteria) {
      return;
    }
    this.last = criteria;
    const seq = ++this.seq;
    this._loading.set(true);
    this._error.set(null);
    this.search(criteria)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          if (seq !== this.seq) {
            return;
          }
          // Vừa xoá hết dòng của trang cuối: lùi về trang trước.
          if (page.items.length === 0 && page.page > 0) {
            this.load({ ...criteria, page: page.page - 1 });
            return;
          }
          this._rows.set(page.items);
          this._page.set({ page: page.page, size: page.size, totalElements: page.totalElements });
          this._loading.set(false);
        },
        error: (error: unknown) => {
          if (seq !== this.seq) {
            return;
          }
          this._rows.set([]);
          this._error.set(fileErrorMessage(error, (key) => this.i18n.t(key)) ?? this.loadFailedKey);
          this._loading.set(false);
        },
      });
  }

  /** Trả `true` khi thành công; lỗi chỉ báo bằng toast, danh sách giữ nguyên. */
  protected async write(
    action$: Observable<unknown>,
    doneKey: string,
    failedKey: string,
  ): Promise<boolean> {
    try {
      await firstValueFrom(action$, { defaultValue: null });
      this.toast.success(this.i18n.t(doneKey));
      this.load();
      return true;
    } catch (error) {
      this.toast.error(
        fileErrorMessage(error, (key) => this.i18n.t(key)) ?? this.i18n.t(failedKey),
      );
      return false;
    }
  }
}

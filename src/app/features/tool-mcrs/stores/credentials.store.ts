import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { CredentialsApiService } from '../api/credentials-api.service';
import type { CredentialSearchCriteria, CredentialSummary } from '../models/credential.model';

export const CREDENTIALS_PAGE_SIZE = 10;

/** Danh sách tài khoản: phân trang, tìm kiếm và xóa. Không giữ giá trị bí mật. */
@Injectable()
export class CredentialsStore {
  private readonly api = inject(CredentialsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private seq = 0;
  private criteria: CredentialSearchCriteria = { q: null, page: 0, size: CREDENTIALS_PAGE_SIZE };

  private readonly _rows = signal<readonly CredentialSummary[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: CREDENTIALS_PAGE_SIZE, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  load(criteria: CredentialSearchCriteria = this.criteria): void {
    this.criteria = criteria;
    const seq = ++this.seq;
    this._loading.set(true);
    this._error.set(null);
    this.api
      .search(criteria)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          if (seq !== this.seq) {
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
          this._error.set(extractErrorMessage(error) ?? 'toolMcrs.credentials.loadFailed');
          this._loading.set(false);
        },
      });
  }

  /** Trả `true` khi đã xóa; lỗi chỉ báo bằng toast, danh sách giữ nguyên. */
  remove(id: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.api
        .remove(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.toast.success(this.i18n.t('toolMcrs.credentials.deleted'));
            this.load();
            resolve(true);
          },
          error: (error: unknown) => {
            this.toast.error(
              extractErrorMessage(error) ?? this.i18n.t('toolMcrs.credentials.deleteFailed'),
            );
            resolve(false);
          },
        });
    });
  }
}

import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { GlossaryApiService } from '../api/glossary-api.service';
import type { GlossaryEntryRow } from '../models/glossary-entry.model';

/** Bảng thuật ngữ của một tiểu thuyết: danh sách và duyệt (`approve` chỉ cập nhật đúng dòng, không tải lại). */
@Injectable()
export class GlossaryStore {
  private readonly api = inject(GlossaryApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _rows = signal<readonly GlossaryEntryRow[]>([]);
  readonly rows: Signal<readonly GlossaryEntryRow[]> = this._rows.asReadonly();
  private readonly _loading = signal(false);
  readonly loading: Signal<boolean> = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error: Signal<string | null> = this._error.asReadonly();

  load(novelId: string): void {
    this._loading.set(true);
    this._error.set(null);
    this.api
      .list(novelId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this._rows.set(rows);
          this._loading.set(false);
        },
        error: (e: unknown) => {
          this._rows.set([]);
          this._error.set(extractErrorMessage(e) ?? 'novelTranslate.glossary.loadFailed');
          this._loading.set(false);
        },
      });
  }

  approve(novelId: string, id: string): void {
    this.api
      .approve(novelId, id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this._rows.update((rows) => rows.map((r) => (r.id === id ? updated : r)));
        },
        error: (e: unknown) => {
          this._error.set(extractErrorMessage(e) ?? 'novelTranslate.glossary.approveFailed');
        },
      });
  }
}

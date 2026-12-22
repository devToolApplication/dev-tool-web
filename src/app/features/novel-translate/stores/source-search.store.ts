import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subscription, catchError, from, map, mergeMap } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { NovelsApiService } from '../api/novels-api.service';
import { SourceDiscoveryApiService } from '../api/source-discovery-api.service';
import type { SourceBrowseParams } from '../api/source-discovery-api.service';
import type { SourceBookDetail, SourceBookRow } from '../models/source-book.model';

/** Tìm/duyệt truyện nguồn trên piaotia.com và theo dõi (tạo/gắn novel có nguồn). */
@Injectable()
export class SourceSearchStore {
  private readonly api = inject(SourceDiscoveryApiService);
  private readonly novelsApi = inject(NovelsApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _rows = signal<readonly SourceBookRow[]>([]);
  readonly rows: Signal<readonly SourceBookRow[]> = this._rows.asReadonly();
  private readonly _loading = signal(false);
  readonly loading: Signal<boolean> = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error: Signal<string | null> = this._error.asReadonly();
  private readonly _trackError = signal<string | null>(null);
  readonly trackError: Signal<string | null> = this._trackError.asReadonly();
  private readonly _tracking = signal<string | null>(null);
  readonly tracking: Signal<string | null> = this._tracking.asReadonly();
  private readonly _tracked = signal<ReadonlySet<string>>(new Set());
  readonly tracked: Signal<ReadonlySet<string>> = this._tracked.asReadonly();

  private readonly _details = signal<ReadonlyMap<string, SourceBookDetail>>(new Map());
  readonly details: Signal<ReadonlyMap<string, SourceBookDetail>> = this._details.asReadonly();
  private listRequest: Subscription | null = null;
  private detailRequest: Subscription | null = null;

  search(type: 'title' | 'author', keyword: string): void {
    this.run(this.api.search(type, keyword));
  }

  browse(params: SourceBrowseParams): void {
    this.run(this.api.browse(params));
  }

  /** Nạp lại tập bookPath đã theo dõi từ danh sách novel hiện có, để trạng thái "Đang theo dõi" không mất khi tải lại trang. */
  loadTracked(): void {
    this.novelsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          const bookPaths = rows.map((r) => r.sourceBookPath).filter((p): p is string => !!p);
          this._tracked.set(new Set(bookPaths));
        },
        error: () => {
          // Best-effort seed: giữ nguyên tập đang theo dõi trong phiên này.
        },
      });
  }

  track(row: SourceBookRow): void {
    this._tracking.set(row.bookPath);
    this._trackError.set(null);
    this.api
      .attach(null, {
        bookPath: row.bookPath,
        originalTitle: row.originalTitle,
        translatedTitle: row.translatedTitle,
        author: row.author,
        ...this._details().get(row.bookPath),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this._tracked.update((tracked) => new Set(tracked).add(row.bookPath));
          this._tracking.set(null);
        },
        error: (e: unknown) => {
          this._trackError.set(extractErrorMessage(e) ?? 'novelTranslate.sourceSearch.trackFailed');
          this._tracking.set(null);
        },
      });
  }

  private run(source: ReturnType<SourceDiscoveryApiService['search']>): void {
    this._loading.set(true);
    this._error.set(null);
    this.listRequest?.unsubscribe();
    this.detailRequest?.unsubscribe();
    this.listRequest = source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (rows) => {
        this._rows.set(rows);
        this._loading.set(false);
        this.loadDetails(rows);
      },
      error: (e: unknown) => {
        this._rows.set([]);
        this._error.set(extractErrorMessage(e) ?? 'novelTranslate.sourceSearch.loadFailed');
        this._loading.set(false);
      },
    });
  }

  /** Thẻ hiện ngay; mô tả và thể loại về sau, vài cuốn một lúc. Cuốn lỗi thì bỏ qua. */
  private loadDetails(rows: readonly SourceBookRow[]): void {
    const missing = rows.filter((row) => !this._details().has(row.bookPath));
    this.detailRequest = from(missing)
      .pipe(
        mergeMap(
          (row) =>
            this.api.detail(row.bookPath).pipe(
              map((detail) => [row.bookPath, detail] as const),
              catchError(() => EMPTY),
            ),
          3,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(([bookPath, detail]) =>
        this._details.update((all) => new Map(all).set(bookPath, detail)),
      );
  }
}

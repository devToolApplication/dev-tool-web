import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, from, map, mergeMap, switchMap, tap, toArray } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ChapterStatusApiService } from '../api/chapter-status-api.service';
import type { ChapterStatusRow } from '../models/novel.model';

const MAX_PAGE = 200;
const MAX_PAGE_REQUESTS = 4;

/** Chương đang dịch hoặc đang chờ tới lượt thì không chọn thêm được. */
export const selectable = (row: ChapterStatusRow): boolean =>
  row.state !== 'TRANSLATING' && !row.queued;

/** Các chương đang chọn, giữ qua các trang. */
@Injectable()
export class ChapterSelectionStore {
  private readonly api = inject(ChapterStatusApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly picked = signal<ReadonlyMap<string, ChapterStatusRow>>(new Map());
  private readonly _loading = signal(false);
  private readonly _selectingAll = signal(false);

  readonly ids = computed<ReadonlySet<string>>(() => new Set(this.picked().keys()));
  readonly rows = computed(() =>
    [...this.picked().values()].sort((a, b) => a.position - b.position),
  );
  readonly selectingAll = this._selectingAll.asReadonly();
  readonly error = signal<string | null>(null);

  clear(): void {
    this.picked.set(new Map());
  }

  toggle(row: ChapterStatusRow): void {
    this.set([row], !this.picked().has(row.chapterId));
  }

  set(rows: readonly ChapterStatusRow[], on: boolean): void {
    this.picked.update((current) => {
      const next = new Map(current);
      for (const row of rows) {
        if (!on) next.delete(row.chapterId);
        else if (selectable(row)) next.set(row.chapterId, row);
      }
      return next;
    });
  }

  selectRange(novelId: string, from: number, to: number): void {
    if (this._loading()) return;
    const first = Math.max(1, Math.min(from, to));
    const last = Math.max(from, to);
    const firstPage = Math.floor((first - 1) / MAX_PAGE);
    const lastPage = Math.floor((last - 1) / MAX_PAGE);
    const load = (page: number) => this.api.list(novelId, page, MAX_PAGE, null);
    this._loading.set(true);
    this.error.set(null);
    // The first page says how many there are, so "to 999999" asks for no empty pages.
    load(firstPage)
      .pipe(
        switchMap((head) => {
          const end = Math.min(lastPage, head.totalPages - 1);
          const rest = Array.from(
            { length: Math.max(0, end - firstPage) },
            (_, index) => firstPage + index + 1,
          );
          return this.loadPages(rest, load, MAX_PAGE_REQUESTS - 1).pipe(
            map((tail) => [head, ...tail]),
          );
        }),
      )
      .pipe(
        tap((results) =>
          this.set(
            results
              .flatMap((result) => result.items)
              .filter((row) => row.position >= first && row.position <= last),
            true,
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this._loading.set(false)),
      )
      .subscribe({
        error: (e: unknown) => this.failed(e),
      });
  }

  selectAllUntranslated(novelId: string): void {
    if (this._loading()) return;
    this._loading.set(true);
    this.error.set(null);
    this._selectingAll.set(true);
    this.api
      .list(novelId, 0, MAX_PAGE, 'NOT_TRANSLATED', true)
      .pipe(
        switchMap((firstPage) => {
          const pages = Array.from(
            { length: Math.max(0, firstPage.totalPages - 1) },
            (_, index) => index + 1,
          );
          return this.loadPages(
            pages,
            (page) => this.api.list(novelId, page, MAX_PAGE, 'NOT_TRANSLATED', true),
            MAX_PAGE_REQUESTS - 1,
          ).pipe(map((remainingPages) => [firstPage, ...remainingPages]));
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this._loading.set(false);
          this._selectingAll.set(false);
        }),
      )
      .subscribe({
        next: (results) => {
          const rows = results.flatMap((result) => result.items);
          if (!rows.length) this.error.set('novelTranslate.chapters.nothingNext');
          this.set(rows, true);
        },
        error: (e: unknown) => this.failed(e),
      });
  }

  private loadPages(
    pages: readonly number[],
    request: (page: number) => ReturnType<ChapterStatusApiService['list']>,
    concurrency = MAX_PAGE_REQUESTS,
  ) {
    return from(pages).pipe(
      mergeMap((page) => request(page), concurrency),
      toArray(),
    );
  }

  private failed(error: unknown): void {
    this.error.set(extractErrorMessage(error) ?? 'novelTranslate.chapters.loadFailed');
  }
}
